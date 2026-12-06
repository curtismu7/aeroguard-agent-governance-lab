import React from "react";
import { createRoot } from "react-dom/client";
import "./labActors.js";
import App from "./App.jsx";
import "./styles/standalone-ui.css";
import "./story/story.css";
import "./components/JsonPane.css";
import "./agent-run/agent-run.css";
import "./agent-run/ping-spinner.css";
import "./components/VerifyMark.css";
import "./app.css";

createRoot(document.getElementById("root")).render(<App />);
