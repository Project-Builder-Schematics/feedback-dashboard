import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import { PublicApp } from "./PublicApp.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PublicApp />
  </React.StrictMode>,
);
