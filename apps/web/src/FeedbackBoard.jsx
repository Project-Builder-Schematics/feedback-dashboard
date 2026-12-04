import React from "react";
import { Dashboard } from "./Dashboard.jsx";
import { Downloads } from "./Downloads.jsx";
import { IssueBoard } from "./IssueBoard.jsx";
import { useIssues } from "./useIssues.js";

export function FeedbackBoard({ tabs, token, onUnauthorized }) {
  const results = useIssues(tabs, token, onUnauthorized);
  return (
    <>
      <Dashboard tabs={tabs} results={results} />
      <Downloads token={token} />
      <h2 className="section-title">Issues</h2>
      <IssueBoard tabs={tabs} results={results} />
    </>
  );
}
