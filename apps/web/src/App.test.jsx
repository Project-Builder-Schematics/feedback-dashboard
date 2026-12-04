import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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
    closed_at: state === "closed" ? "2026-12-03T10:00:00Z" : null,
    ...(pull ? { pull_request: {} } : {}),
  };
}

const BREW_URL = "homebrew-tap/releases";
const NPM_POINT = "downloads/point/last-month/@pbuilder/sdk";
const NPM_RANGE = "downloads/range/last-month/@pbuilder/sdk";

function release(tag, counts) {
  return {
    tag_name: tag,
    html_url: `https://github.com/example/${tag}`,
    published_at: "2026-12-01T00:00:00Z",
    assets: counts.map((download_count) => ({ download_count })),
  };
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

function mockGitHub(byRepo, { brew = [[release("v1", [1])]], npm = { total: 10, days: [1, 2] } } = {}) {
  const fetchMock = vi.fn(async (url) => {
    const target = String(url);
    if (target.includes(BREW_URL)) {
      const page = Number(new URL(target).searchParams.get("page"));
      const reply = brew;
      if (!Array.isArray(reply)) return json({ message: "x" }, reply.status);
      return json(reply[page - 1] ?? []);
    }
    if (target.includes(NPM_POINT)) {
      return npm.status ? json({}, npm.status) : json({ downloads: npm.total });
    }
    if (target.includes(NPM_RANGE)) {
      return npm.status ? json({}, npm.status) : json({ downloads: npm.days.map((downloads, i) => ({ day: `2026-11-${10 + i}`, downloads })) });
    }
    const repo = Object.keys(byRepo).find((name) => String(url).includes(`/repos/${ORG}/${name}/issues`));
    const reply = repo ? byRepo[repo] : { status: 404 };
    if (Array.isArray(reply)) return json(reply);
    return json({ message: "x" }, reply.status);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const githubCalls = (fetchMock) => fetchMock.mock.calls.filter(([url]) => String(url).includes("api.github.com"));
const board = () => within(screen.getByRole("region", { name: "Issue list" }));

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
    expect(screen.queryByRole("button", { name: "CLI" })).toBeNull();
    for (const [, init] of githubCalls(fetchMock)) {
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
    expect((await board().findByRole("alert")).textContent).toMatch(/rate limit/i);
  });

  it("shows a message on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    render(<PublicApp />);
    expect((await board().findByRole("alert")).textContent).toMatch(/network/i);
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

  it("includes CLI and Engine in the dashboard repository selector", async () => {
    localStorage.setItem(TOKEN_KEY, "tok");
    mockSupabase(null);
    mockGitHub({
      "project-builder-feedback": [],
      "project-builder-sdk": [],
      "project-builder-cli": [issue(7, "CLI crash", { type: "Bug" })],
      "project-builder-engine": [issue(8, "Engine crash", { type: "Bug" })],
    });
    render(<AdminApp />);

    const bugs = () => screen.getByRole("article", { name: "Bugs" });
    await waitFor(() => expect(within(bugs()).getByText("Open").nextSibling.textContent).toBe("2"));
    await userEvent.click(screen.getByRole("button", { name: "Engine" }));
    expect(within(bugs()).getByText("Open").nextSibling.textContent).toBe("1");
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
    expect(githubCalls(fetchMock).every(([, init]) => init.headers.Authorization === "Bearer gho_session")).toBe(true);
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
    expect((await board().findByRole("alert")).textContent).toMatch(/does not have access/i);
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

describe("dashboard", () => {
  const SAMPLE = {
    "project-builder-feedback": [
      issue(1, "Bug a", { type: "Bug" }),
      issue(2, "Bug b", { type: "Bug", state: "closed" }),
      issue(3, "Idea", { type: "Improvement" }),
    ],
    "project-builder-sdk": [issue(4, "SDK bug", { type: "Bug" }), issue(5, "Plan", { type: "Proposal", state: "closed" })],
  };
  const figure = (card, label) => within(screen.getByRole("article", { name: card })).getByText(label).nextSibling.textContent;

  it("shows open and closed counts per type across all repositories", async () => {
    mockGitHub(SAMPLE);
    render(<PublicApp />);

    await waitFor(() => expect(figure("Bugs", "Open")).toBe("2"));
    expect(figure("Bugs", "Closed")).toBe("1");
    expect(figure("Improvements", "Open")).toBe("1");
    expect(figure("Improvements", "Closed")).toBe("0");
    expect(figure("Proposals", "Open")).toBe("0");
    expect(figure("Proposals", "Closed")).toBe("1");
  });

  it("narrows the counts to the selected repository", async () => {
    mockGitHub(SAMPLE);
    render(<PublicApp />);
    await waitFor(() => expect(figure("Bugs", "Open")).toBe("2"));

    await userEvent.click(screen.getByRole("button", { name: "SDK" }));
    expect(figure("Bugs", "Open")).toBe("1");
    expect(figure("Bugs", "Closed")).toBe("0");
    expect(figure("Proposals", "Closed")).toBe("1");

    await userEvent.click(within(screen.getByRole("group", { name: "Repository" })).getByRole("button", { name: "All" }));
    expect(figure("Bugs", "Open")).toBe("2");
  });

  it("summarises the weekly series and filters it by type", async () => {
    const now = new Date();
    const recent = (days) => new Date(now.getTime() - days * 86400000).toISOString();
    const dated = (number, type, createdDaysAgo, closedDaysAgo) => ({
      ...issue(number, `Item ${number}`, { type, state: closedDaysAgo === undefined ? "open" : "closed" }),
      created_at: recent(createdDaysAgo),
      closed_at: closedDaysAgo === undefined ? null : recent(closedDaysAgo),
    });
    mockGitHub({
      "project-builder-feedback": [dated(1, "Bug", 3, 1), dated(2, "Bug", 20), dated(3, "Improvement", 10), dated(4, "Bug", 400)],
      "project-builder-sdk": [],
    });
    render(<PublicApp />);

    await waitFor(() => expect(screen.getByTestId("weekly-summary").textContent).toBe("3 opened, 1 closed in the last 12 weeks."));
    await userEvent.click(screen.getByRole("button", { name: "Improvements" }));
    expect(screen.getByTestId("weekly-summary").textContent).toBe("1 opened, 0 closed in the last 12 weeks.");
  });

  it("sums every asset of every release across paginated releases", async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => release(`v${i}`, [1, 2]));
    mockGitHub(SAMPLE, { brew: [page1, [release("old", [10, 5])]] });
    render(<PublicApp />);

    const card = await screen.findByRole("article", { name: "CLI downloads" });
    await waitFor(() => expect(within(card).getByText("315")).toBeTruthy());
    expect(within(card).getAllByRole("link")).toHaveLength(5);
  });

  it("shows the npm total for the last month", async () => {
    mockGitHub(SAMPLE, { npm: { total: 3859, days: [5, 9] } });
    render(<PublicApp />);

    const card = await screen.findByRole("article", { name: "SDK downloads" });
    await waitFor(() => expect(within(card).getByText("3,859")).toBeTruthy());
    expect(screen.getByText(/not unique users/i)).toBeTruthy();
  });

  it("keeps the issue panels when a downloads API fails", async () => {
    mockGitHub(SAMPLE, { brew: { status: 403 }, npm: { status: 500 } });
    render(<PublicApp />);

    await waitFor(() => expect(figure("Bugs", "Open")).toBe("2"));
    const downloads = within(screen.getByRole("region", { name: "Downloads" }));
    const alerts = await downloads.findAllByRole("alert");
    expect(alerts.map((alert) => alert.textContent).join(" ")).toMatch(/rate limit/i);
    expect(alerts.map((alert) => alert.textContent).join(" ")).toMatch(/npm downloads could not be loaded/i);
    expect(screen.getByRole("link", { name: "Bug a" })).toBeTruthy();
  });

  it("shows which repository failed and counts the rest", async () => {
    mockGitHub({ "project-builder-feedback": [issue(1, "Bug a", { type: "Bug" })], "project-builder-sdk": { status: 403 } });
    render(<PublicApp />);

    await waitFor(() => expect(figure("Bugs", "Open")).toBe("1"));
    const stats = within(screen.getByRole("region", { name: "Issue statistics" }));
    expect((await stats.findByRole("alert")).textContent).toMatch(/SDK: GitHub rate limit/);
  });
});
