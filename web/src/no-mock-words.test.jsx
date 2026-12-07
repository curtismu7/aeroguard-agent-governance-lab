// Final-UI rule 2 supersedes the older "no mode words" rule: the shared mode control, mode modal and Story's
// simulated marker must say Mock/Real. This walker scans every other label for accidental mode/engine words, while
// preserving evidence data and the lab's explicitly named product terms. Wire URLs count as data wherever they appear.
//
// Exceptions remain explicit: DATA raw panes/wire text, Q3 lab-simulated, Q4 Scripted/mock-authorize,
// RULE 5 Simulate, product "policy engine", and FINAL UI .mode-modal, [data-testid="mode-seg"] and [data-testid="story-simulated"].
// Evidence actor names, lifelines and recorded stage names stay as the data supplied them; the header, lead and chat stay scanned.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { forgetWorkspace } from "./workspace";
import { BANNER_HOSTED_TEXT, BANNER_LOCAL_TEXT, FULL_INFO, INFO, denyBody, mockApi, mockInRealBody, runBody } from "./testFixtures";

const WORDS = /mock|simulat|offline|\bengine\b|scripted/i;
// Actor names, lifelines and recorded filter stages are evidence data: a hop that says "Mock IdP" must not be rewritten.
// The shared step detail's "Answered by" / "Decided by" values are actor names too (evidence kit round 5, 2026-12-07); their labels are still checked.
const EVIDENCE_DATA = ["[data-testid='sdp-fact-answered'] dd", "[data-testid='sdp-fact-decided'] dd", ".sq-lbtn", ".sq-row", ".rl-f", ".sq-call", ".rl-f__call", ".sdp__stages", ".sdp__title", "[data-testid^='starter-actor-']", "[data-testid='step-detail-window'] .floating-dialog__title", "[aria-label='Short view'] button", ".sq-actors > button", ".ev-actorcard-dialog", ".ev-call", ".tp-node__name", ".ev-starter__cast", ".ev-tag[data-testid='mock-tag']", ".ev-tag[title='Produced by this lab']", ".rl2-route", ".rl2-thumb__r"];
const DATA = [".mode-modal", '[data-testid="mode-seg"]', '[data-testid="story-simulated"]', ".jsonbox", ".json", ".jwire", ".http__url", ".http__line", ".fact__v", '[data-testid="claim-diff"]', '[data-testid="sdp-kv"]', ...EVIDENCE_DATA, "script", "style"];
const RUN_TAGS = new Set(["lab-simulated", "MOCK", "MOCK engine"]);
const EXCEPTIONS = [/lab-simulated/g, /\bScripted\b/g, /mock-authorize/g, /\bSimulate\b/g, /policy engine/gi];
const ATTRS = ["aria-label", "title", "placeholder", "alt"];
const isWire = (text) => /(?:GET|POST|PUT|PATCH|DELETE) https:\/\/\S+/.test(text);

// Every reader-visible string under `root`, with where it came from. jsdom has no innerText, so own text nodes stand in for it.
export function readable(root) {
  const out = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (DATA.some((sel) => el.closest(sel))) continue;
    if (el.dataset?.testid === "sdp-status" || RUN_TAGS.has(el.textContent.trim())) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").trim();
    if (own) out.push({ where: `${el.tagName.toLowerCase()}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""} text`, text: own });
    for (const a of ATTRS) if (el.getAttribute(a)) out.push({ where: `${el.tagName.toLowerCase()} ${a}`, text: el.getAttribute(a) });
    if (/^(INPUT|TEXTAREA)$/.test(el.tagName) && el.value && el.type !== "password") out.push({ where: `${el.tagName.toLowerCase()} value`, text: el.value });
  }
  return out;
}
export const offenders = (root) => readable(root).filter(({ text }) => !isWire(text) && WORDS.test(EXCEPTIONS.reduce((t, re) => t.replace(re, ""), text))).map(({ where, text }) => `${where}: ${text.slice(0, 140)}`);
const walk = (label) => { const bad = offenders(document.body); expect(bad, `${label}: ${bad.join("\n")}`).toEqual([]); };

let api;
const boot = async (state = {}, { hosted = false } = {}) => {
  api = mockApi({ ...(hosted ? { info: { hosted: true, hostedBanner: BANNER_HOSTED_TEXT } } : {}), ...state });
  vi.stubGlobal("fetch", api);
  render(<App />);
  await screen.findByTestId("uc-UC1");
  await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe(state.mode || "mock"));
  return userEvent.setup();
};
const runUc = async (u, id) => { await u.click(screen.getByTestId(`uc-${id}`)); await u.click(screen.getByTestId("run")); await screen.findByTestId(/^(result|refusal)$/); };
beforeEach(() => { window.location.hash = ""; window.sessionStorage.clear(); window.sessionStorage.setItem("aag-mode-seen-mock", "1"); window.sessionStorage.setItem("aag-mode-seen-real", "1"); window.localStorage.clear(); forgetWorkspace(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("the walk itself", () => {
  test("it finds a banned word in text and in each attribute, and skips the named exceptions", () => {
    const host = document.createElement("div");
    host.innerHTML = '<p>a mock label</p><button aria-label="Run in mock">x</button><span title="the engine">y</span><input placeholder="offline" value="scripted"><img alt="simulated"><p>lab-simulated, Scripted, mock-authorize, Simulate, policy engine</p><pre class="json">idp.mock.example</pre>';
    expect(offenders(host).map((x) => x.split(":")[0])).toEqual(["p text", "button aria-label", "span title", "input placeholder", "input value", "img alt"]);
    host.insertAdjacentHTML("beforeend", '<div class="sq-actors"><button>Mock IdP<span>done</span></button></div><div class="ev-actorcard-dialog">Mock IdP history</div><button class="tp-node__name">Mock IdP topology</button><div class="ev-call">Mock IdP request</div><button>Mock IdP outside the actor strip</button>');
    expect(offenders(host).some((x) => x.includes("button text: Mock IdP outside the actor strip"))).toBe(true);
    for (const recorded of ["Mock IdPdone", "Mock IdP history", "Mock IdP topology", "Mock IdP request"]) expect(offenders(host).some((x) => x.includes(recorded))).toBe(false);
  });
});

describe("no mock, simulated, offline, engine or scripted word on any page", () => {
  test("Agent page: a run, the Why list, all five evidence views, a step detail, Quick Config and the Demo guide (opened on the lab's own engine)", async () => {
    const u = await boot();
    expect(screen.getAllByTestId("banner")).toHaveLength(1);
    expect(screen.getByTestId("mode-mock")).toHaveTextContent("Mock");
    walk("before a run");
    await runUc(u, "UC1");
    walk("after a run");
    await u.click(screen.getByTestId("row-1"));
    walk("step detail");
    for (const tab of ["reel", "topology", "tokens", "flow", "sequence"]) { await u.click(screen.getByTestId(`evtab-${tab}`)); walk(`${tab} tab`); }
    await u.click(screen.getByTestId("qc-open")); await screen.findByTestId("quick-config"); walk("Quick Config");
    await u.click(screen.getByTestId("qc-close"));
    await u.click(screen.getByTestId("help-menu")); await u.click(screen.getByTestId("help-link")); await screen.findByTestId("demo-guide"); walk("Demo guide");
  });

  test("a held use case: the approval card, and the phone with its dialog open", async () => {
    const u = await boot({ runAnswer: (id) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(runBody(id, { outcome: "HITL_REQUIRED" })) }) });
    await runUc(u, "UC7");
    await screen.findByTestId("turn-approval");
    await screen.findByTestId("mock-phone-dialog");
    walk("held run with the phone open");
  });

  test("a guided run and a run the gateway cannot serve (shown like any other)", async () => {
    const u = await boot();
    await u.click(screen.getByTestId("uc-UC-LEARN2")); await u.click(screen.getByTestId("run")); await screen.findByTestId("result");
    walk("guided run");
    cleanup(); vi.unstubAllGlobals();
    const u2 = await boot({ mode: "live", live: "allowed", full: true, signedIn: true, info: { ...INFO, ...FULL_INFO }, realAnswer: (id) => mockInRealBody(id) });
    await runUc(u2, "UC1");
    walk("a Real-opened lab, run on the gateway-less path");
  });

  test("a Real-opened lab: the sign-in dialog and a Real run", async () => {
    const u = await boot({ mode: "live", live: "allowed", full: true, password: "typed-7-by-hand", info: { ...INFO, ...FULL_INFO } });
    await u.click(screen.getByTestId("uc-UC1")); await u.click(screen.getByTestId("run"));
    await screen.findByTestId("signin-dialog");
    walk("sign-in dialog");
    await u.type(screen.getByTestId("signin-password"), "typed-7-by-hand");
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(screen.getByTestId("outcome").textContent).toBe("REAL_PERMIT"));
    walk("a Real run");
    await u.click(screen.getByTestId("evtab-tokens")); walk("Real tokens");
  });

  test("a run the lab's own tool server answered: the page, every step detail (Answered by, Decided by) and the tokens", async () => {
    const served = new Set(["gateway-check", "authorize-decision", "tool-dispatched", "tool-held", "tool-refused", "api-call"]);
    const b = denyBody("UC1");
    b.run.provider = "local"; b.run.gatewayTrace = []; b.run.reply = { who: "Tool server", text: "The tool server refused this request (HTTP 403, access_denied) under the lab's own policy (local), not PingOne Authorize. Nothing was run." };
    b.run.hops = b.run.hops.map((h) => (served.has(h.kind) ? { ...h, provider: "local", answeredBy: "tool server (local)", ...(h.kind === "authorize-decision" ? { from: "gateway", to: "gateway", title: "Lab policy (local)", decision: { outcome: "DENY", by: "lab policy (local), not PingOne Authorize" } } : {}) } : h));
    const u = await boot({ mode: "live", live: "allowed", full: true, signedIn: true, info: { ...INFO, ...FULL_INFO }, realAnswer: () => b });
    await runUc(u, "UC1");
    walk("a tool server run");
    for (const row of screen.getAllByTestId(/^row-\d+$/)) { await u.click(row); walk(`step detail: ${row.getAttribute("data-testid")}`); }
    await u.click(screen.getByTestId("evtab-tokens")); walk("tool server tokens");
  });

  test("every step of a refused Real run: its detail with the RFC column open (the specification text per hop kind)", async () => {
    const u = await boot({ mode: "live", live: "allowed", full: true, signedIn: true, info: { ...INFO, ...FULL_INFO }, realAnswer: (id) => denyBody(id) });
    await runUc(u, "UC1");
    for (const row of screen.getAllByTestId(/^row-\d+$/)) {
      await u.click(row);
      const toggle = screen.getByTestId("rfc-toggle");
      if (toggle.getAttribute("aria-pressed") !== "true") await u.click(toggle);
      walk(`step detail with RFC info: ${row.getAttribute("data-testid")}`);
    }
  });

  test("Compare, Run history, Diagram, Talk track, Presenter mode and an extra page", async () => {
    const u = await boot();
    await runUc(u, "UC7");
    await u.click(screen.getByTestId("nav-page-approval")); walk("extra page");
    await u.click(screen.getByTestId("nav-agent"));
    await u.click(screen.getByTestId("open-compare")); await waitFor(() => expect(screen.getAllByTestId("decision-card")).toHaveLength(2)); walk("Compare");
    await u.click(screen.getByTestId("back-to-chat"));
    await u.click(screen.getByTestId("nav-runs")); await screen.findAllByTestId("history-row"); walk("Run history");
    await u.click(screen.getByTestId("nav-diagram")); await screen.findByTestId("simulate"); walk("Diagram");
    await u.click(screen.getByTestId("nav-talk")); await screen.findByTestId("talk-track"); walk("Talk track");
    await u.click(screen.getByTestId("nav-agent"));
    await u.keyboard("p"); await screen.findByTestId("agenda-steps"); walk("Presenter mode");
  });

  test("the hosted copy: no old React banner or mode control, and a run", async () => {
    const u = await boot({}, { hosted: true });
    expect(screen.getAllByTestId("banner")).toHaveLength(1);
    expect(screen.queryByTestId("mode-seg")).toBeNull();
    await runUc(u, "UC1");
    walk("hosted run");
    expect(fireEvent).toBeTruthy();
  });
});
