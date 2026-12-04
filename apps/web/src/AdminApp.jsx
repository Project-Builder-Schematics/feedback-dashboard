import React, { useCallback, useEffect, useState } from "react";
import { FeedbackBoard } from "./FeedbackBoard.jsx";
import { PRIVATE_TABS, PUBLIC_TABS } from "./github.js";
import { getSupabaseClient } from "./supabase.js";

const TOKEN_KEY = "project-builder-github-token";
const TABS = [...PUBLIC_TABS, ...PRIVATE_TABS];

export function AdminApp() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [ready, setReady] = useState(Boolean(token));
  const supabase = getSupabaseClient();

  useEffect(() => {
    if (token || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const provided = data?.session?.provider_token;
      if (provided) {
        localStorage.setItem(TOKEN_KEY, provided);
        setToken(provided);
      }
      setReady(true);
    });
  }, [token, supabase]);

  const clearToken = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setReady(true);
  }, []);

  const signIn = () =>
    supabase.auth.signInWithOAuth({
      provider: "github",
      options: {
        scopes: "repo",
        redirectTo: new URL("admin/", window.location.origin + import.meta.env.BASE_URL).href,
      },
    });

  const signOut = async () => {
    await supabase?.auth.signOut();
    clearToken();
  };

  return (
    <main className="page">
      <header className="header">
        <h1>Project Builder feedback admin</h1>
        {token && <button onClick={signOut}>Sign out</button>}
      </header>
      {token ? (
        <FeedbackBoard tabs={TABS} token={token} onUnauthorized={clearToken} />
      ) : !ready ? (
        <p className="muted">Loading…</p>
      ) : supabase ? (
        <div className="signin">
          <p className="muted">Sign in with a GitHub account that can read the private repositories to see the CLI and Engine issues.</p>
          <button className="primary" onClick={signIn}>Sign in with GitHub</button>
        </div>
      ) : (
        <p role="alert" className="notice">Sign-in is not configured for this build.</p>
      )}
    </main>
  );
}
