import { useEffect, useState } from "react";
import { fetchIssues } from "./github.js";

export function useIssues(tabs, token, onUnauthorized) {
  const [results, setResults] = useState({});

  useEffect(() => {
    let cancelled = false;
    for (const tab of tabs) {
      fetchIssues(tab.repo, token).then(
        (issues) => !cancelled && setResults((prev) => ({ ...prev, [tab.id]: { issues } })),
        (error) => {
          if (cancelled) return;
          if (error.kind === "unauthorized") onUnauthorized?.();
          else setResults((prev) => ({ ...prev, [tab.id]: { error: error.kind } }));
        },
      );
    }
    return () => {
      cancelled = true;
    };
  }, [tabs, token, onUnauthorized]);

  return results;
}
