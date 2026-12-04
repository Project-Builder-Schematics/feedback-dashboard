import React, { useEffect, useState } from "react";
import { fetchBrewDownloads, fetchNpmDownloads } from "./downloads.js";

const MESSAGES = {
  "rate-limit": "rate limit reached or access refused. Try again in a few minutes.",
  network: "could not be loaded. Check your connection and retry.",
};
const format = new Intl.NumberFormat("en-US");

function useLoad(load, key) {
  const [state, setState] = useState({});
  useEffect(() => {
    let cancelled = false;
    load().then(
      (data) => !cancelled && setState({ data }),
      (error) => !cancelled && setState({ error: error.message }),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export function Downloads({ token }) {
  const brew = useLoad(() => fetchBrewDownloads(token), token);
  const npm = useLoad(fetchNpmDownloads, "npm");
  const peak = Math.max(1, ...(npm.data?.daily ?? []).map((day) => day.downloads));

  return (
    <section className="panel" aria-label="Downloads">
      <h2 className="section-title">Downloads</h2>
      <div className="cards two">
        <article className="card" aria-label="CLI downloads">
          <h3 className="mono-label">CLI through Homebrew · all releases</h3>
          {brew.error && (
            <p role="alert" className="notice">
              Homebrew downloads {MESSAGES[brew.error] ?? MESSAGES.network}
            </p>
          )}
          {!brew.data && !brew.error && <p className="muted">Loading…</p>}
          {brew.data && (
            <>
              <p className="big">{format.format(brew.data.total)}</p>
              <ul className="releases">
                {brew.data.latest.map((release) => (
                  <li key={release.tag}>
                    <a href={release.url} target="_blank" rel="noreferrer">{release.tag}</a>
                    <span className="mono">{format.format(release.downloads)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
        <article className="card" aria-label="SDK downloads">
          <h3 className="mono-label">SDK on npm · last month</h3>
          {npm.error && (
            <p role="alert" className="notice">
              npm downloads {MESSAGES[npm.error] ?? MESSAGES.network}
            </p>
          )}
          {!npm.data && !npm.error && <p className="muted">Loading…</p>}
          {npm.data && (
            <>
              <p className="big">{format.format(npm.data.total)}</p>
              <div className="spark" aria-hidden="true">
                {npm.data.daily.map((day) => (
                  <span key={day.day} title={`${day.day}: ${day.downloads}`} style={{ height: `${(day.downloads / peak) * 100}%` }} />
                ))}
              </div>
            </>
          )}
        </article>
      </div>
      <p className="muted">Counts every download, including upgrades and CI runs, not unique users.</p>
    </section>
  );
}
