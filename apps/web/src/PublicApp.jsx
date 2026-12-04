import React from "react";
import { IssueBoard } from "./IssueBoard.jsx";
import { PUBLIC_TABS } from "./github.js";

export function PublicApp() {
  return (
    <main className="page">
      <header className="header">
        <h1>Project Builder feedback</h1>
        <p className="muted">
          Open reports from the community.{" "}
          <a href="https://github.com/Project-Builder-Schematics/project-builder-feedback/issues/new/choose">Report an issue</a>
          {" · "}
          <a href="admin/">Admin</a>
        </p>
      </header>
      <IssueBoard tabs={PUBLIC_TABS} />
    </main>
  );
}
