import { afterEach, expect, test } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EvidenceColumn from "./components/EvidenceColumn.jsx";
import StepDetailPanel from "./components/StepDetailPanel.jsx";
import Json, { decodedTokensIn } from "./components/TokenJson.jsx";
import { UC1_RUN } from "./evidence/fixtures.js";

const jwt = (value) => decodedTokensIn(value)[0].raw;

afterEach(() => { cleanup(); window.localStorage.clear(); });

test("the lab adapter mounts one step detail across views and detail fullscreen", async () => {
  const user = userEvent.setup();
  render(<EvidenceColumn hops={UC1_RUN} shown={UC1_RUN} selected={5} started JsonView={Json}
    views={["sequence", "reel"]} view="sequence" onSelect={() => {}} onCloseDetail={() => {}} />);
  expect(screen.getByTestId("sdp-popout")).toBeTruthy();
  expect(screen.getAllByTestId("step-detail")).toHaveLength(1);
  expect(document.querySelector(".lab-canonical-detail")).toBeNull();
  expect(screen.getAllByTestId("evidence-call")).toHaveLength(1);
  expect(screen.queryByText("Click a step, an actor or a tool-call pill for its full detail.")).toBeNull();
  await user.click(screen.getByTestId("evtab-reel"));
  expect(screen.getAllByTestId("step-detail")).toHaveLength(1);
  await user.click(screen.getByTestId("detail-fullscreen"));
  expect(screen.getAllByTestId("step-detail")).toHaveLength(1);
  expect(screen.getByRole("dialog", { name: "Step 5 details, full screen" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Exit full screen" }));
  expect(screen.getAllByTestId("step-detail")).toHaveLength(1);
});

test("a terminal served hold enables completion without waiting for another hop", () => {
  const hops = UC1_RUN.map((hop, index) => index === 2 ? { ...hop, verdict: "held" } : hop);
  render(<EvidenceColumn hops={hops} shown={hops} selected={null} started holds="terminal" JsonView={Json}
    views={["sequence"]} view="sequence" onSelect={() => {}} onCloseDetail={() => {}}
    decision={{ outcome: "HOLD", text: "A person must approve." }} working={false} />);
  expect(screen.getByTestId("verdict-banner")).toHaveTextContent("WAITING FOR APPROVAL");
  expect(screen.getByTestId("save-run").getAttribute("aria-disabled")).toBeNull();
});

test("detail keeps recorded HTTP values raw and decodes a token at exactly one boundary", () => {
  const token = jwt({ access_token: ["eyJhbGciOiJSUzI1NiIsImtpZCI6ImthZ2UifQ", "eyJzdWIiOiJhbGljZSJ9", "c2ln"].join(".") });
  const hop = { n: 1, title: "Token request", verdict: "ok", from: "agent", to: "gateway", request: { method: "POST", url: "https://p1.example/token", headers: { authorization: `Bearer ${token}`, code_verifier: "a-verifier-that-must-remain-visible" }, body: { authorization_code: "the-code" } }, response: { status: 200 } };
  render(<StepDetailPanel hops={[hop]} selected={1} />);
  const http = screen.getByRole("group", { name: "Step 1 request" });
  expect(http).toHaveTextContent(token);
  expect(http).toHaveTextContent("a-verifier-that-must-remain-visible");
  expect(http).toHaveTextContent("the-code");
  expect(http).not.toHaveTextContent("<hidden>");
  expect(screen.getAllByTestId("decoded-tokens")).toHaveLength(1);
  expect(screen.getByTestId("key-facts")).toHaveTextContent("200");
});

test("key facts survive response-only and paired-call steps; answered requests are shown", () => {
  const call = { n: 1, title: "Gateway calls", verdict: "ok", from: "agent", to: "gateway", request: { calls: [{ method: "POST", url: "https://tools.example/write" }] }, response: { calls: [{ status: 201 }] }, decision: { outcome: "PERMIT", by: "the policy" } };
  const { rerender } = render(<StepDetailPanel hops={[call]} selected={1} />);
  expect(screen.getByTestId("key-facts")).toHaveTextContent("201");
  expect(screen.getByTestId("key-facts")).toHaveTextContent("the policy");
  expect(screen.getByTestId("step-detail-calls")).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Step 1 response" })).toBeNull();
  const answer = { n: 1, title: "Answer", from: "tools", to: "gateway", verdict: "ok", answers: 2, request: { method: "POST", url: "https://tools.example/answer" }, response: { status: 200 } };
  const waiting = { n: 2, title: "Response only", from: "gateway", to: "tools", verdict: "ok", response: { status: 201 } };
  rerender(<StepDetailPanel hops={[answer, waiting]} selected={2} />);
  expect(screen.getByTestId("key-facts")).toHaveTextContent("201");
  expect(screen.getByRole("group", { name: "Step 2 answered request" })).toHaveTextContent("answer");
});

test("the lab adapter forwards the view's important keys to both raw HTTP panes", () => {
  const hop = { n: 1, title: "Call", verdict: "ok", from: "agent", to: "gateway", request: { method: "POST", body: { arguments: { issue: "PLAT-412" }, ordinary: "request" } }, response: { status: 428, body: { status: "held", ordinary: "response" } } };
  render(<EvidenceColumn hops={[hop]} shown={[hop]} selected={1} started JsonView={Json}
    views={["sequence"]} view="sequence" onSelect={() => {}} onCloseDetail={() => {}} />);
  const request = screen.getByRole("group", { name: "Step 1 request" });
  const response = screen.getByRole("group", { name: "Step 1 response" });
  expect([...request.querySelectorAll('[data-hot="true"] > .jform__k')].map((n) => n.textContent)).toContain("arguments");
  expect([...response.querySelectorAll('[data-hot="true"] > .jform__k')].map((n) => n.textContent)).toContain("status");
  expect(request.querySelector('[data-hot="true"] > .jform__k')?.textContent).not.toBe("ordinary");
  expect(response.querySelectorAll('[data-hot="true"]')).toHaveLength(1);
});

test("detail state survives a parent rerender without remounting its JSON panes", () => {
  const hop = { n: 1, title: "Opaque response", verdict: "ok", from: "agent", to: "gateway", response: { status: 200, body: { stable: true } } };
  const { rerender } = render(<StepDetailPanel hops={[hop]} selected={1} />);
  const pane = screen.getByRole("group", { name: "Step 1 response" }).querySelector(".jsonbox");
  pane.dataset.unchanged = "yes";
  rerender(<StepDetailPanel hops={[hop]} selected={1} />);
  expect(pane).toHaveAttribute("data-unchanged", "yes");
});
