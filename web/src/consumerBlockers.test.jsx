import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";
import ConsumerViews from "./agent-run/ConsumerViews.jsx";
import { saveChat } from "./agent-run/chatResume.js";
import useChatResume from "./agent-run/useChatResume.js";

// BLOCKED: kit at 5835d4b9. These are the proposed upstream regressions, deliberately lab-local so every vendored file stays canonical.
// They are expected failures: an upstream fix will turn them red, after which this file is removed and the assertions move to shared/agent-run.
function ResumeLab({ rebuild }) {
  const [turns, setTurns] = useState([]);
  useChatResume({ labId: "/blocked-kit/", turns, setTurns, mode: "mock", modeKnown: true, rebuild });
  return null;
}

test.fails("BLOCKED: kit -- the resume hook passes the original turn's vertical to the rebuild callback", () => {
  saveChat("/blocked-kit/", [{ id: 1, said: "show my upcoming trips", text: "Two upcoming trips.", ucId: "UC1", vertical: "airlines" }]);
  let restored;
  // The visitor has since chosen software; the kit has no vertical in the restored turn to tell App's rebuild which catalog owns UC1.
  render(<ResumeLab rebuild={(turn) => { restored = turn; }} />);
  expect(restored).toMatchObject({ vertical: "airlines", ucId: "UC1" });
});

test.fails("BLOCKED: kit -- the phone view switch closes Menu and focuses the Full page's #main", () => {
  window.history.replaceState(null, "", "/?details=1");
  render(<ConsumerViews labId="/blocked-kit/" site={{ hero: { title: "PingAir" }, cards: [] }} agent={<div data-testid="blocked-agent" />} />);
  fireEvent.click(screen.getByTestId("menu-button"));
  fireEvent.click(screen.getByTestId("extra-view-switch-sheet"));
  expect(document.querySelector(".ca-view")).toHaveAttribute("data-ca-view", "full");
  // Current kit: the unwrapped sheet ViewSwitch leaves this overlay covering ca-back-to-site; focus remains on its old button.
  expect(screen.queryByTestId("menu-sheet")).toBeNull();
  expect(document.activeElement).toBe(document.querySelector(".ca-page#main"));
});
