import React from "react";
import { FeedbackBoard } from "./FeedbackBoard.jsx";
import { PUBLIC_TABS } from "./github.js";

export function PublicApp() {
  return (
    <main className="page">
      <header className="header">
        <h1>Project Builder feedback</h1>
        <p className="muted">
          Bugs, improvements and proposals reported by the community.{" "}
          <a href="https://github.com/Project-Builder-Schematics/project-builder-feedback/issues/new/choose">Report an issue</a>
          {" · "}
          <a href="admin/">Admin</a>
        </p>
      </header>
      <FeedbackBoard tabs={PUBLIC_TABS} />
    </main>
  );
}
