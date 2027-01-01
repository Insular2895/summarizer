import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist/wght.css";
import { App } from "./app/App.tsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
