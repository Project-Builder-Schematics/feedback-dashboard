import React, { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ISSUE_TYPES } from "./github.js";
import { MESSAGES } from "./messages.js";
import { countByType, TYPE_LABELS, TYPE_TONES, weeklySeries } from "./stats.js";

const CHART_TYPES = ["All", ...ISSUE_TYPES];
const LINE_COLORS = { opened: "#7f56d9", closed: "#5b606b" };

export function Dashboard({ tabs, results }) {
  const [repo, setRepo] = useState("all");
  const [chartType, setChartType] = useState("All");

  const failed = tabs.filter((tab) => results[tab.id]?.error);
  const loading = tabs.some((tab) => !results[tab.id]);
  const scope = tabs.filter((tab) => results[tab.id]?.issues && (repo === "all" || tab.id === repo));
  const issues = scope.flatMap((tab) => results[tab.id].issues);
  const counts = countByType(issues);
  const series = weeklySeries(issues, chartType);
  const opened = series.reduce((sum, week) => sum + week.opened, 0);
  const closed = series.reduce((sum, week) => sum + week.closed, 0);
  const largest = Math.max(1, ...ISSUE_TYPES.flatMap((type) => scope.map((tab) => totalOf(results[tab.id].issues, type))));

  return (
    <section className="panel" aria-label="Issue statistics">
      <div className="panel-head">
        <h2 className="section-title">Issues</h2>
        <div className="chips" role="group" aria-label="Repository">
          {[{ id: "all", label: "All" }, ...tabs].map((item) => (
            <button key={item.id} className="chip" aria-pressed={repo === item.id} onClick={() => setRepo(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {failed.map((tab) => (
        <p key={tab.id} role="alert" className="notice">
          {tab.label}: {MESSAGES[results[tab.id].error]}
        </p>
      ))}
      {loading && <p className="muted">Loading issues…</p>}

      <div className="cards">
        {ISSUE_TYPES.map((type) => (
          <article key={type} className={`card tone-${TYPE_TONES[type]}`} aria-label={TYPE_LABELS[type]}>
            <h3 className="mono-label">{TYPE_LABELS[type]}</h3>
            <dl className="figures">
              <div>
                <dt>Open</dt>
                <dd>{loading ? "…" : counts[type].open}</dd>
              </div>
              <div>
                <dt>Closed</dt>
                <dd>{loading ? "…" : counts[type].closed}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <div className="card">
        <h3 className="mono-label">Total by type and repository</h3>
        {ISSUE_TYPES.map((type) => (
          <ul key={type} className={`bars tone-${TYPE_TONES[type]}`} aria-label={`${TYPE_LABELS[type]} by repository`}>
            {scope.map((tab) => {
              const total = totalOf(results[tab.id].issues, type);
              return (
                <li key={tab.id} className="bar-row">
                  <span className="bar-label">
                    {TYPE_LABELS[type]} · {tab.label}
                  </span>
                  <span className="bar-track" aria-hidden="true">
                    <span className="bar-fill" style={{ width: `${(total / largest) * 100}%` }} />
                  </span>
                  <span className="bar-value">{total}</span>
                </li>
              );
            })}
          </ul>
        ))}
      </div>

      <div className="card">
        <div className="panel-head">
          <h3 className="mono-label">Opened and closed per week, last 12 weeks</h3>
          <div className="chips" role="group" aria-label="Chart type">
            {CHART_TYPES.map((name) => (
              <button key={name} className="chip" aria-pressed={chartType === name} onClick={() => setChartType(name)}>
                {name === "All" ? "All" : TYPE_LABELS[name]}
              </button>
            ))}
          </div>
        </div>
        <p className="muted" data-testid="weekly-summary">
          {opened} opened, {closed} closed in the last 12 weeks.
        </p>
        <div className="chart" role="img" aria-label="Line chart of issues opened and closed per week">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
              <CartesianGrid stroke="#e4e5e9" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 12, fill: "#5b606b" }} tickFormatter={(day) => day.slice(5)} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5b606b" }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="opened" stroke={LINE_COLORS.opened} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="closed" stroke={LINE_COLORS.closed} strokeWidth={2} strokeDasharray="5 4" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}

function totalOf(issues, type) {
  return issues.filter((item) => item.type === type).length;
}
