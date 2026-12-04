import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AdminApp } from "./AdminApp.jsx";
import { PublicApp } from "./PublicApp.jsx";
import { getSupabaseClient } from "./supabase.js";

vi.mock("./supabase.js", () => ({ getSupabaseClient: vi.fn() }));

const ORG = "Project-Builder-Schematics";
const TOKEN_KEY = "project-builder-github-token";

function issue(number, title, { type, state = "open", pull = false, labels = [] } = {}) {
  return {
    number,
    title,
    state,
    html_url: `https://github.com/example/${number}`,
    labels: labels.map((name) => ({ name })),
    type: type ? { name: type } : null,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-03T10:00:00Z",
    ...(pull ? { pull_request: {} } : {}),
  };
}

function mockGitHub(byRepo) {
  const fetchMock = vi.fn(async (url) => {
    const repo = Object.keys(byRepo).find((name) => String(url).includes(`/repos/${ORG}/${name}/issues`));
    const reply = repo ? byRepo[repo] : { status: 404 };
    if (Array.isArray(reply)) return new Response(JSON.stringify(reply), { status: 200 });
    return new Response(JSON.stringify({ message: "x" }), { status: reply.status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function mockSupabase(session = null) {
  const auth = {
    getSession: vi.fn(async () => ({ data: { session } })),
    signInWithOAuth: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({ error: null })),
  };
  getSupabaseClient.mockReturnValue({ auth });
  return auth;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("public page", () => {
  it("lists issues from the feedback and SDK repos and excludes pull requests", async () => {
    const fetchMock = mockGitHub({
      "project-builder-feedback": [issue(1, "Generator hangs", { type: "Bug" }), issue(2, "A pull request", { pull: true })],
      "project-builder-sdk": [issue(3, "SDK typings")],
    });
    render(<PublicApp />);

    const link = await screen.findByRole("link", { name: "Generator hangs" });
    expect(link.getAttribute("href")).toBe("https://github.com/example/1");
    expect(screen.queryByText("A pull request")).toBeNull();

    await userEvent.click(screen.getByRole("tab", { name: "SDK" }));
    expect(await screen.findByRole("link", { name: "SDK typings" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "CLI" })).toBeNull();
    for (const [url, init] of fetchMock.mock.calls) {
      expect(String(url)).toContain("api.github.com");
      expect(init?.headers?.Authorization).toBeUndefined();
    }
  });

  it("filters by type and state and shows counts", async () => {
    mockGitHub({
      "project-builder-feedback": [
        issue(1, "Open bug", { type: "Bug" }),
        issue(2, "Open idea", { type: "Improvement" }),
        issue(3, "Closed bug", { type: "Bug", state: "closed" }),
        issue(4, "Untyped"),
      ],
      "project-builder-sdk": [],
    });
    render(<PublicApp />);
    await screen.findByRole("link", { name: "Open bug" });

    expect(screen.getByRole("button", { name: "All 3" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bug 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Improvement 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Proposal 0" })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Bug 1" }));
    expect(screen.getByRole("link", { name: "Open bug" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Open idea" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Untyped" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Closed" }));
    expect(screen.getByRole("link", { name: "Closed bug" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Open bug" })).toBeNull();
  });

  it("shows a message when GitHub rate-limits the request", async () => {
    mockGitHub({ "project-builder-feedback": { status: 403 }, "project-builder-sdk": [] });
    render(<PublicApp />);
    expect((await screen.findByRole("alert")).textContent).toMatch(/rate limit/i);
  });

  it("shows a message on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    render(<PublicApp />);
    expect((await screen.findByRole("alert")).textContent).toMatch(/network/i);
  });
});

describe("admin page", () => {
  it("asks for GitHub sign-in when there is no stored token", async () => {
    const auth = mockSupabase(null);
    const fetchMock = mockGitHub({});
    render(<AdminApp />);

    await userEvent.click(await screen.findByRole("button", { name: "Sign in with GitHub" }));
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "github",
      options: { scopes: "repo", redirectTo: "http://localhost:3000/admin/" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stores the provider token from the session and sends it to GitHub", async () => {
    mockSupabase({ provider_token: "gho_session" });
    const fetchMock = mockGitHub({
      "project-builder-feedback": [issue(1, "Public one")],
      "project-builder-sdk": [],
      "project-builder-cli": [issue(7, "CLI crash", { type: "Bug" })],
      "project-builder-engine": [],
    });
    render(<AdminApp />);

    await userEvent.click(await screen.findByRole("tab", { name: "CLI" }));
    expect(await screen.findByRole("link", { name: "CLI crash" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Engine" })).toBeTruthy();
    expect(localStorage.getItem(TOKEN_KEY)).toBe("gho_session");
    expect(fetchMock.mock.calls.every(([, init]) => init.headers.Authorization === "Bearer gho_session")).toBe(true);
  });

  it("clears the token and asks to sign in again on 401", async () => {
    localStorage.setItem(TOKEN_KEY, "expired");
    mockSupabase(null);
    mockGitHub({ "project-builder-feedback": { status: 401 } });
    render(<AdminApp />);

    expect(await screen.findByRole("button", { name: "Sign in with GitHub" })).toBeTruthy();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("says the account lacks access when a private repo returns 404", async () => {
    localStorage.setItem(TOKEN_KEY, "tok");
    mockSupabase(null);
    mockGitHub({
      "project-builder-feedback": [],
      "project-builder-sdk": [],
      "project-builder-cli": { status: 404 },
    });
    render(<AdminApp />);

    await userEvent.click(await screen.findByRole("tab", { name: "CLI" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/does not have access/i);
  });

  it("signs out of GitHub token and Supabase session", async () => {
    localStorage.setItem(TOKEN_KEY, "tok");
    const auth = mockSupabase(null);
    mockGitHub({ "project-builder-feedback": [], "project-builder-sdk": [] });
    render(<AdminApp />);

    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(await screen.findByRole("button", { name: "Sign in with GitHub" })).toBeTruthy();
  });
});
