import { beforeEach, afterEach, expect, test } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import App, { AgentNav } from "./App.jsx";
import { mockApi } from "./testFixtures.js";
import { forgetWorkspace } from "./workspace.js";

const boot = async (state = {}) => {
  const api = mockApi(state);
  vi.stubGlobal("fetch", api);
  const view = render(<App />);
  await screen.findByTestId("uc-UC1");
  await waitFor(() => expect(screen.getByTestId("mode")).toHaveAttribute("data-mode", state.mode || "mock"));
  return { api, ...view };
};

beforeEach(() => {
  window.location.hash = "";
  window.sessionStorage.clear();
  window.localStorage.clear();
  forgetWorkspace();
  document.documentElement.removeAttribute("data-theme");
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test("canonical shell: shared nav slot, Mock | Real, one View menu and no React banner", async () => {
  await boot();
  expect(document.querySelector(".top-menu__row > .shell-nav")).not.toBeNull();
  expect(document.querySelectorAll(".shell-bar .shell-right")).toHaveLength(1);
  expect(screen.getByTestId("mode-seg")).toHaveAttribute("aria-label", "Mode");
  expect(screen.getByTestId("mode-mock")).toHaveTextContent("Mock");
  expect(screen.getByTestId("mode-real")).toHaveTextContent("Real");
  expect(screen.getByTestId("mode-real")).toHaveAttribute("aria-disabled", "true");
  expect(screen.queryByTestId("mode-select")).toBeNull();
  expect(screen.queryByTestId("mode-real-btn")).toBeNull();
  expect(screen.queryByTestId("banner")).toBeNull();
  expect(screen.getByTestId("view-menu")).toBeInTheDocument();
});

test("the mode modal is honest about lab-invented data and the represented, never-called HIVE", async () => {
  await boot();
  const modal = screen.getByTestId("mode-modal");
  expect(modal).toHaveAttribute("data-mode", "mock");
  expect(modal).toHaveTextContent("MOCK");
  expect(modal).toHaveTextContent("lab-invented");
  expect(modal).toHaveTextContent(/HIVE.*represented.*never called/i);
  await userEvent.setup().click(screen.getByTestId("mode-modal-ok"));
  expect(screen.queryByTestId("mode-modal")).toBeNull();
  expect(window.sessionStorage.getItem("aag-mode-seen-mock")).toBe("1");
});

test("a locked Real remains in Mock and makes no POST; the modal can be dismissed with Escape", async () => {
  const { api } = await boot();
  const user = userEvent.setup();
  await user.keyboard("{Escape}");
  expect(screen.queryByTestId("mode-modal")).toBeNull();
  await user.click(screen.getByTestId("mode-real"));
  expect(api.calls.filter((c) => c.path === "/api/mode" && c.method === "POST")).toHaveLength(0);
  expect(screen.getByTestId("mode")).toHaveAttribute("data-mode", "mock");
  expect(screen.getByTestId("mode-mock")).toHaveAttribute("aria-pressed", "true");
});

test("switching modes uses the shared control, tells the truth, and shows each mode's modal once", async () => {
  const { api } = await boot({ live: "allowed" });
  const user = userEvent.setup();
  await user.click(screen.getByTestId("mode-modal-ok"));
  expect(screen.getByTestId("mode-real")).not.toHaveAttribute("aria-disabled", "true");
  await user.click(screen.getByTestId("mode-real"));
  await waitFor(() => expect(screen.getByTestId("mode")).toHaveAttribute("data-mode", "live"));
  expect(api.calls.some((c) => c.path === "/api/mode" && c.method === "POST" && c.body.source === "real")).toBe(true);
  const realModal = await screen.findByTestId("mode-modal");
  expect(realModal).toHaveAttribute("data-mode", "real");
  expect(realModal).toHaveTextContent("REAL");
  expect(realModal).toHaveTextContent(/configured.*(host|system)/i);
  await user.click(screen.getByTestId("mode-modal-ok"));
  await user.click(screen.getByTestId("mode-mock"));
  await waitFor(() => expect(screen.getByTestId("mode")).toHaveAttribute("data-mode", "mock"));
  expect(screen.queryByTestId("mode-modal")).toBeNull(); // already seen this mode once in this session
});

test("mode controls wait for the server answer, and a failed answer makes no Mock or Real claim", async () => {
  const api = mockApi();
  let answer;
  const pending = new Promise((resolve) => { answer = resolve; });
  vi.stubGlobal("fetch", (url, opts) => (String(url) === "/api/mode" && (opts?.method || "GET") === "GET" ? pending : api(url, opts)));
  const view = render(<App />);
  await screen.findByTestId("uc-UC1");
  expect(screen.queryByTestId("mode-seg")).toBeNull();
  expect(screen.getByTestId("mode")).toHaveAttribute("data-mode", "");
  answer({ ok: true, status: 200, json: () => Promise.resolve({ mode: "mock", live: "refused" }) });
  await screen.findByTestId("mode-seg");
  view.unmount();

  vi.stubGlobal("fetch", (url, opts) => (String(url) === "/api/mode" && (opts?.method || "GET") === "GET" ? Promise.reject(new Error("offline")) : api(url, opts)));
  render(<App />);
  await screen.findByText("Server did not answer.");
  expect(screen.queryByTestId("mode-seg")).toBeNull();
  expect(screen.queryByTestId("mode-modal")).toBeNull();
  expect(screen.getByTestId("mode")).toHaveAttribute("data-mode", "");
});

test("navigation copies have unique ids before a layout effect runs", () => {
  function InitialCopies() {
    useState(null); // Match App's preceding hook so React's SSR useId stays stable.
    return <><AgentNav current="agent" extraKey="" extraNav={[]} onSelect={() => {}} /><AgentNav current="agent" extraKey="" extraNav={[]} onSelect={() => {}} /></>;
  }
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  let html;
  try { html = renderToString(<InitialCopies />); } finally { error.mockRestore(); }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
  const initial = ids.filter((id) => id.startsWith("initial-tab-") && id.endsWith("-agent"));
  expect(initial).toHaveLength(2);
});

test("the phone sheet gets distinct tab relationships, closes on navigation, and keeps one Shelf URL", async () => {
  await boot({ info: { shelfUrl: "http://shelf.example" } });
  const user = userEvent.setup();
  await user.click(screen.getByTestId("mode-modal-ok"));
  await user.click(screen.getByTestId("menu-button"));
  const sheet = screen.getByTestId("menu-sheet");
  const selected = within(sheet).getByRole("tab", { selected: true });
  expect(selected).toHaveAttribute("aria-controls", "agent-tabpanel");
  expect(selected.id).not.toBe(document.querySelector(".top-menu__row > .shell-nav [aria-selected='true']").id);
  expect(selected.id.startsWith("phone-tab-")).toBe(true);
  expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "tab-agent");
  const ids = [...document.querySelectorAll("[id]")].map((n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(document.querySelectorAll('a[href="http://shelf.example"]')).toHaveLength(2); // desktop and open-sheet placements
  await user.click(within(sheet).getByTestId("nav-diagram"));
  const diagramTab = await screen.findByTestId("nav-diagram");
  expect(diagramTab).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByTestId("menu-sheet")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("main"));
});

test("theme and text size are operated only through the shared View menu", async () => {
  await boot();
  const user = userEvent.setup();
  await user.click(screen.getByTestId("mode-modal-ok"));
  await user.click(screen.getByTestId("view-menu"));
  const view = screen.getByTestId("view-pop");
  await user.click(within(view).getByTestId("view-theme-dark"));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await user.click(within(view).getByRole("button", { name: "A+, larger text" }));
  expect(window.localStorage.getItem("aag-font-step")).toBe("L");
  expect(screen.queryByTestId("theme-select")).toBeNull();
  expect(screen.queryByTestId("font-stepper")).toBeNull();
});
