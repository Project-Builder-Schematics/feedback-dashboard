import React, { useEffect, useState } from "react";
import { fetchIssues, ISSUE_TYPES } from "./github.js";

const MESSAGES = {
  "rate-limit": "GitHub rate limit reached or access refused. Try again in a few minutes.",
  network: "Network error while contacting GitHub. Check your connection and retry.",
  "not-found": "This account does not have access to this repository.",
};

export function IssueBoard({ tabs, token, onUnauthorized }) {
  const [active, setActive] = useState(tabs[0].id);
  const [results, setResults] = useState({});
  const [type, setType] = useState("All");
  const [state, setState] = useState("open");
  const tab = tabs.find((item) => item.id === active) ?? tabs[0];
  const result = results[tab.id];

  useEffect(() => {
    if (results[tab.id]) return;
    let cancelled = false;
    fetchIssues(tab.repo, token).then(
      (issues) => !cancelled && setResults((prev) => ({ ...prev, [tab.id]: { issues } })),
      (error) => {
        if (cancelled) return;
        if (error.kind === "unauthorized") onUnauthorized?.();
        else setResults((prev) => ({ ...prev, [tab.id]: { error: error.kind } }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [tab.id, tab.repo, token, results, onUnauthorized]);

  const inState = (result?.issues ?? []).filter((item) => item.state === state);
  const visible = type === "All" ? inState : inState.filter((item) => item.type === type);
  const count = (name) => (name === "All" ? inState.length : inState.filter((item) => item.type === name).length);

  return (
    <section>
      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <button key={item.id} role="tab" aria-selected={item.id === tab.id} onClick={() => setActive(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="filters">
        <div className="filter-group">
          {["All", ...ISSUE_TYPES].map((name) => (
            <button key={name} aria-pressed={type === name} onClick={() => setType(name)}>
              {name} <span className="count">{count(name)}</span>
            </button>
          ))}
        </div>
        <div className="filter-group">
          {[["open", "Open"], ["closed", "Closed"]].map(([value, label]) => (
            <button key={value} aria-pressed={state === value} onClick={() => setState(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {result?.error && <p role="alert" className="notice">{MESSAGES[result.error]}</p>}
      {!result && <p className="muted">Loading issues…</p>}
      {result?.issues && visible.length === 0 && <p className="muted">No issues match these filters.</p>}
      <ul className="issues">
        {visible.map((item) => (
          <li key={item.number} className="issue">
            <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
            <div className="meta">
              <span>#{item.number}</span>
              {item.type && <span className="badge">{item.type}</span>}
              <span className="badge state">{item.state}</span>
              {item.labels.map((label) => (
                <span key={label} className="badge label">{label}</span>
              ))}
              <span>Created {item.createdAt.slice(0, 10)}</span>
              <span>Updated {item.updatedAt.slice(0, 10)}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
