// Full Real in the page (owner, 2026-11-10): the standard Sign in modal (pi.flow only, no redirect, the username filled in, the password typed),
// NOT RUN per skipped hop (no REAL, MOCK or LIVE label anywhere: owner 2026-11-16), and the replies the real servers' answers map to.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import RunPanel from "./components/RunPanel";
import { forgetWorkspace } from "./workspace";
import { FULL_INFO, INFO, denyBody, jwtOf, mockApi, mockInRealBody, noActBody, realBody, withTokenHops } from "./testFixtures";

const PASSWORD = ["typed", "-by-", "the-", "person-", "7"].join("");
let api;
const boot = async (state = {}) => {
  api = mockApi({ mode: "live", live: "allowed", full: true, password: PASSWORD, info: { ...INFO, ...FULL_INFO }, prompts: [
    { uc: "UC1", text: "show my balance", title: "Delegated access (consent only)", track: "foundations", expectedOutcome: "PERMIT", route: "Here" },
    { uc: "UC7", text: "transfer $600 from checking to savings", title: "Transfer needs step-up", track: "controls", expectedOutcome: "STEP_UP", route: "Here" },
    { uc: "UC5", text: "use the wrong scope", title: "Wrong or insufficient scope", track: "attacks", expectedOutcome: "DENY_403", route: "Here" },
  ], ...state });
  vi.stubGlobal("fetch", api);
  render(<App />);
  await screen.findByTestId("wtt-select");
  const u = userEvent.setup();
  await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("live")); // the server opens the workspace in Real when it is configured
  return u;
};
const runIt = async (u) => { await u.click(screen.getByTestId("run")); await screen.findByTestId(/^(result|refusal)$/); };
const rects = Element.prototype.getClientRects;
beforeEach(() => {
  // The shared Story host requires laid-out targets; jsdom lays out nothing, so use its supported visibility convention.
  Element.prototype.getClientRects = function getClientRects() { return this.closest("[hidden]") ? [] : [{ x: 0, y: 0, width: 10, height: 10 }]; };
});
afterEach(() => { Element.prototype.getClientRects = rects; cleanup(); vi.unstubAllGlobals(); forgetWorkspace(); window.history.replaceState(null, "", "/"); document.getElementById("story-style")?.remove(); document.querySelectorAll(".story-hl,.story-bub,.story-slide,.story-rail,.story-proof").forEach((e) => e.remove()); try { window.localStorage.clear(); window.sessionStorage.clear(); window.sessionStorage.setItem("aag-mode-seen-mock", "1"); window.sessionStorage.setItem("aag-mode-seen-real", "1"); } catch { /* ignore */ } });

describe("Details in Real", () => {
  test("explicit Sign out rejects a late reauthentication answer instead of restoring the session", async () => {
    const u = await boot({ signedIn: true });
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    const calls = [];
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const method = opts.method || "GET"; const path = String(url).split("?")[0];
      calls.push({ method, path, body: opts.body ? JSON.parse(opts.body) : undefined });
      if (path === "/api/run/UC1" && calls.filter((c) => c.path === path && c.method === "POST").length === 1) return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: "sign_in_required", detail: "Sign in again." }) });
      if (path === "/api/signin" && method === "POST") return pending;
      return api(url, opts);
    });
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    // The supported popped-out dialog can stay open while the main window signs out.
    await u.click(screen.getByTestId("who"));
    await u.click(screen.getByTestId("sign-out"));
    release({ ok: true, status: 200, json: () => Promise.resolve({ signedIn: true, user: { name: "lab-demo-user" }, steps: [] }) });
    await screen.findByTestId("sign-in");
    await waitFor(() => expect(screen.getByTestId("mode-msg").textContent).toBe("Signed out."));
    expect(screen.queryByTestId("signin-dialog")).toBeNull();
    expect(screen.queryByTestId("who")).toBeNull();
    expect(calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(1);
    expect(api.state.signedIn).toBe(false);
  });

  test("Story cannot show Mock wording or auto-play before the server-derived Real mode is known", async () => {
    let release;
    const pendingMode = new Promise((resolve) => { release = resolve; });
    const calls = [];
    api = mockApi({ mode: "live", live: "allowed", full: true, signedIn: true, info: { ...INFO, ...FULL_INFO }, prompts: [{ uc: "UC1", text: "show my balance", title: "Delegated access (consent only)", track: "foundations", expectedOutcome: "PERMIT", route: "Here" }] });
    const slide = (title) => ({ title, header: "Story readiness", lead: "Read this first.", verdict: "Ready.", colA: { heading: "Before", lines: ["Wait for the mode."] }, colB: { heading: "After", lines: ["Start the story."] } });
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const method = opts.method || "GET"; const path = String(url).split("?")[0];
      calls.push({ method, path, body: opts.body ? JSON.parse(opts.body) : undefined });
      if (path === "/api/mode" && method === "GET") return pendingMode;
      if (path === "/api/story/wording") return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ opening: slide("Opening"), closing: slide("Done"), slides: {}, steps: {} }) });
      return api(url, opts);
    });
    window.localStorage.setItem("appfire.story.view", "story");
    const u = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(calls.some((c) => c.path === "/api/story/wording")).toBe(true));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/prompts")).toBe(true));
    expect(screen.queryByTestId("story-play")).toBeNull();
    expect(screen.queryByTestId("story-next")).toBeNull();
    expect(screen.queryByTestId("story-simulated")).toBeNull();
    expect(document.querySelector(".story-slide")).toBeNull();
    expect(calls.filter((c) => c.path.startsWith("/api/run/"))).toHaveLength(0);
    release({ ok: true, status: 200, json: () => Promise.resolve({ mode: "live", modes: ["mock", "live"], live: "allowed", liveReason: null }) });
    await screen.findByTestId("story-play");
    expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("live");
    expect(screen.queryByTestId("story-simulated")).toBeNull();
    await u.click(screen.getByTestId("story-play"));
    expect(calls.filter((c) => c.path.startsWith("/api/run/"))).toHaveLength(0);
  });

  test("one allowed Real run supplies Details' hops, tokens and trace without a second POST", async () => {
    const u = await boot({ signedIn: true });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-answer");
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(screen.getAllByTestId("agent-column")).toHaveLength(1);
    expect(screen.getAllByTestId(/^row-\d+$/)).toHaveLength(9);
    expect(screen.getAllByTestId("turn-answer")).toHaveLength(1);
    expect(screen.getByTestId("evidence-count").textContent).toBe("t · 9 hops");
    expect(screen.getByTestId("sequence-view").textContent).toContain("PingOne");
    expect(screen.getByTestId("sequence-view").textContent).not.toContain("Mock IdP");
    expect(screen.getByTestId("sequence-svg").querySelectorAll('[data-actor="pingone"][data-lane="idp"]')).toHaveLength(1);
    const runPosts = api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST");
    expect(runPosts).toHaveLength(1);
    expect(api.state.runs).toEqual([expect.objectContaining({ id: "UC1", outcome: "REAL_PERMIT" })]);
    expect(runPosts[0].body).toMatchObject({ vertical: "airlines", persona: "standard" });
    expect(api.calls.every((c) => c.url.startsWith("/api/")), "the stub page contacts no unexpected host").toBe(true);
  });

  test("a reload restores Real shown text only, with no sign-in POST and no run POST", async () => {
    // Details is the initial and only view.
    const u = await boot({ signedIn: true });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-answer");
    const calls = api.calls.length;
    cleanup();
    vi.stubGlobal("fetch", api);
    render(<App />);
    await screen.findByTestId("turn-restored");
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(screen.getByTestId("turn-restored").textContent).toMatch(/The evidence is not kept/);
    expect(screen.queryByTestId("turn-outcome")).toBeNull();
    expect(screen.getByTestId("turn-said").textContent).toBe("show my balance");
    // A restored Real conversation stays text-only even after the visitor deliberately changes to Mock.
    // It must never become an implicit Mock run just because the active mode changed.
    await u.click(screen.getByTestId("mode-mock"));
    await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("mock"));
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(1);
    expect(api.calls.slice(calls).filter((c) => c.method === "POST").map((c) => c.path)).toEqual(["/api/mode"]);
    expect(api.calls.slice(calls).some((c) => c.path === "/api/signin" && c.method === "POST")).toBe(false);
    // Remount while still in Mock: the Real origin must remain bound to the restored conversation across reloads.
    const beforeSecondRestore = api.calls.length;
    cleanup(); vi.stubGlobal("fetch", api); render(<App />);
    await screen.findByTestId("turn-restored");
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(api.calls.slice(beforeSecondRestore).filter((c) => c.method === "POST")).toHaveLength(0);
    expect(window.sessionStorage.getItem("agent-run.chat:/pingair-agent-governance/")).not.toMatch(/eyJ/);
  });

  test("a held or working turn is never restored for a later reload", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => answer });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-approval");
    await screen.findByTestId("mp-deny");
    const starts = api.calls.filter((c) => c.path === "/api/approval/start" && c.method === "POST");
    expect(starts).toHaveLength(1);
    expect(starts[0].body).toMatchObject({ kind: "real", challengeId: "challenge-stub-1" });
    expect(screen.getByTestId("mock-phone").textContent).not.toMatch(/simulated approval/i);
    await waitFor(() => expect(window.sessionStorage.getItem("agent-run.chat:/pingair-agent-governance/")).toContain("done"));
    expect(window.sessionStorage.getItem("agent-run.chat:/pingair-agent-governance/")).not.toContain("held");
    cleanup(); vi.stubGlobal("fetch", api); render(<App />);
    await screen.findByTestId("turn-restored");
    expect(screen.getByTestId("turn-restored").textContent).toMatch(/The evidence is not kept/);
    expect(screen.getByTestId("turn-restored").textContent).not.toMatch(/REAL_HOLD/);
    expect(screen.queryByTestId("turn-approval")).toBeNull();
    expect(screen.queryByTestId("mp-allow")).toBeNull();
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(1);
    cleanup();
    window.sessionStorage.setItem("agent-run.chat:/pingair-agent-governance/", JSON.stringify({ v: 1, turns: [{ said: "show my balance", status: "done", working: true, ucId: "UC1", text: "unfinished", outcome: "REAL_PERMIT" }] }));
    const before = api.calls.length;
    vi.stubGlobal("fetch", api); render(<App />);
    await screen.findByTestId("turn-restored");
    expect(screen.getByTestId("turn-restored").textContent).not.toMatch(/unfinished|REAL_PERMIT/);
    expect(screen.queryByText("Working on it…")).toBeNull();
    expect(screen.getAllByTestId("agent-mark").some((m) => m.classList.contains("is-working"))).toBe(false);
    expect(api.calls.slice(before).filter((c) => c.method === "POST")).toHaveLength(0);
  });

  test("an approved Real hold updates its conversation turn and its evidence, and reload restores the successful reply", async () => {
    // Details is the initial and only view.
    const held = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const runAnswer = (id, body) => {
      if (body.approvalId) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody(id)) });
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(held) });
    };
    const u = await boot({ signedIn: true, runAnswer, realGate: { UC1: true, UC7: true, UC5: true } });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-approve");
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(1);
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const path = String(url).split("?")[0];
      if (path === "/api/approval/decide") {
        const body = JSON.parse(opts.body || "{}");
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "approved" } }) });
      }
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("mp-approve"));
    await waitFor(() => expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/), { timeout: 5000 });
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(2);
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(screen.queryByTestId("turn-approval")).toBeNull();
    await u.click(screen.getByTestId("uc-UC1"));
    expect(screen.getByTestId("evidence-column")).toBeTruthy();
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(2);
    expect(screen.getByTestId("evidence-count").textContent).toContain("9 hops");
    expect(screen.getAllByTestId(/^row-\d+$/)).toHaveLength(9);
    expect(document.querySelector('[data-testid="sequence-view"]').textContent).toContain("PingOne");
    const calls = api.calls.length;
    cleanup(); vi.stubGlobal("fetch", api); render(<App />);
    await screen.findByTestId("turn-restored");
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(screen.queryByTestId("turn-approval")).toBeNull();
    expect(api.calls.slice(calls).filter((c) => c.method === "POST")).toHaveLength(0);
  });

  test("an approved hold keeps its original turn and receipt when sign-in is required again", async () => {
    // Details is the initial and only view.
    const held = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    let approvalPosts = 0;
    const runAnswer = (id, body) => {
      if (!body.approvalId) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(held) });
      approvalPosts += 1;
      if (approvalPosts === 1) return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: "sign_in_required", detail: "Sign in again." }) });
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody(id)) });
    };
    const u = await boot({ signedIn: true, runAnswer });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-approve");
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/approval/decide") {
        const body = JSON.parse(opts.body || "{}");
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "approved" } }) });
      }
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("mp-approve"));
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/));
    const posts = api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST");
    expect(posts).toHaveLength(3);
    expect(posts.slice(1).map((c) => c.body)).toEqual([
      expect.objectContaining({ approvalId: expect.any(String), said: "show my balance", brain: "scripted" }),
      expect.objectContaining({ approvalId: expect.any(String), said: "show my balance", brain: "scripted" }),
    ]);
    expect(posts[1].body.approvalId).toBe(posts[2].body.approvalId);
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(screen.queryByTestId("signin-dialog")).toBeNull();
    const calls = api.calls.length;
    cleanup(); vi.stubGlobal("fetch", api); render(<App />);
    await screen.findByTestId("turn-restored");
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(api.calls.slice(calls).filter((c) => c.method === "POST")).toHaveLength(0);
  });

  test("an approved full-page Real hold retries once with its receipt, including after reauthentication", async () => {
    const held = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    let approvals = 0;
    const u = await boot({ signedIn: true, runAnswer: (id, body) => {
      if (body.approvalId) {
        approvals += 1;
        if (approvals === 1) return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: "sign_in_required", detail: "Sign in again." }) });
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody(id)) });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(held) });
    } });
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/approval/decide") {
        const body = JSON.parse(opts.body || "{}");
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "approved" } }) });
      }
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("full-sequence"));
    await u.click(screen.getByTestId("uc-UC1"));
    await screen.findByTestId("full-outcome"); await screen.findByTestId("mp-approve"); await u.click(screen.getByTestId("mp-approve"));
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD); await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(screen.getByTestId("full-outcome").textContent).toBe("REAL_PERMIT"));
    const runs = inner.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST");
    expect(runs).toHaveLength(3);
    expect(runs.slice(1).every((r) => r.body.approvalId === "ap-1")).toBe(true);
    expect(inner.calls.filter((c) => c.path === "/api/signin/cancel")).toHaveLength(0);
    expect(screen.queryAllByTestId("turn")).toHaveLength(0); // an evidence-page run must not create a synthetic chat exchange
    expect(inner.calls.filter((c) => c.path === "/api/signin" && c.method === "POST")).toHaveLength(1);
  });

  test("an approved walkthrough Real hold retries with its receipt and preserves reauthentication", async () => {
    const held = realBody("UC7", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    let approvals = 0;
    const u = await boot({ signedIn: true, runAnswer: (id, body) => {
      if (body.approvalId) {
        approvals += 1;
        if (approvals === 1) return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: "sign_in_required", detail: "Sign in again." }) });
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody(id)) });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(held) });
    } });
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/approval/decide") {
        const body = JSON.parse(opts.body || "{}");
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "approved" } }) });
      }
      return inner(url, opts);
    });
    await u.keyboard("p"); await u.click(screen.getByTestId("agenda-pill-escalate"));
    await u.click(screen.getByTestId("agenda-run-UC7"));
    await screen.findByTestId("mp-approve"); await u.click(screen.getByTestId("mp-approve"));
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD); await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(screen.getByTestId("outcome").textContent).toBe("REAL_PERMIT"));
    const runs = inner.calls.filter((c) => c.path === "/api/run/UC7" && c.method === "POST");
    expect(runs).toHaveLength(3);
    expect(runs.slice(1).every((r) => r.body.approvalId === "ap-1")).toBe(true);
    expect(inner.calls.filter((c) => c.path === "/api/signin/cancel")).toHaveLength(0);
    expect(inner.calls.filter((c) => c.path === "/api/signin" && c.method === "POST")).toHaveLength(1);
  });

  test("Start over discards a pending approved-hold reauthentication continuation", async () => {
    // Details is the initial and only view.
    const held = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const releases = [];
    let initialRuns = 0;
    const runCalls = [];
    const u = await boot({ signedIn: true, runAnswer: (id, body) => {
      runCalls.push({ id, body });
      if (++initialRuns === 1) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(held) });
      if (initialRuns < 4) return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ error: "sign_in_required", detail: "Sign in again." }) });
      // After Start over a fresh run succeeds, without inheriting the discarded run's receipt.
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody(id)) });
    } });
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const path = String(url).split("?")[0];
      if (path === "/api/approval/decide") {
        const body = JSON.parse(opts.body || "{}");
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "approved" } }) });
      }
      if (path === "/api/signin/cancel" && opts.method === "POST") return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ cancelled: true }) });
      if (path === "/api/signin" && opts.method === "POST") return new Promise((resolve) => releases.push(() => resolve({ ok: true, status: 200, json: () => Promise.resolve({ signedIn: true, user: { name: "lab-demo-user" } }) })));
      return inner(url, opts);
    });
    await u.type(screen.getByTestId("composer-input"), "show my balance");
    await u.click(screen.getByTestId("composer-send"));
    await screen.findByTestId("mp-approve");
    await u.click(screen.getByTestId("mp-approve"));
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(releases).toHaveLength(1));
    await u.click(screen.getByTestId("start-over"));
    await waitFor(() => expect(inner.state.runs).toHaveLength(0));
    await waitFor(() => expect(screen.queryByTestId("signin-dialog")).toBeNull());
    await u.type(screen.getByTestId("composer-input"), "show my balance");
    await u.click(screen.getByTestId("composer-send"));
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(releases).toHaveLength(2));
    releases[0]();
    await waitFor(() => expect(inner.calls.filter((c) => c.path === "/api/signin/cancel" && c.method === "POST")).toHaveLength(0));
    expect(screen.getByTestId("signin-dialog")).toBeTruthy();
    expect(screen.queryByText(/Signed in with PingOne/)).toBeNull();
    releases[1]();
    await waitFor(() => expect(screen.queryByTestId("signin-dialog")).toBeNull());
    await waitFor(() => expect(runCalls).toHaveLength(4));
    expect(runCalls.filter((c) => c.body?.approvalId)).toHaveLength(1); // only the original approval continuation carries a receipt
    expect(runCalls[3].body.approvalId).toBeUndefined();
    await screen.findByTestId("turn-answer");
    expect(screen.queryAllByTestId("turn")).toHaveLength(1);
  });

  test("Reset invalidates a pending approved-hold reauthentication continuation", async () => {
    // Details is the initial and only view.
    const held = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    let release;
    const u = await boot({ signedIn: true, runAnswer: (id, body) => Promise.resolve(body.approvalId
      ? { ok: false, status: 401, json: () => Promise.resolve({ error: "sign_in_required", detail: "Sign in again." }) }
      : { ok: true, status: 200, json: () => Promise.resolve(held) }) });
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const path = String(url).split("?")[0];
      if (path === "/api/approval/decide") return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: "ap-1", state: "approved" } }) });
      if (path === "/api/signin" && opts.method === "POST") return new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, json: () => Promise.resolve({ signedIn: true, user: { name: "lab-demo-user" } }) }); });
      return inner(url, opts);
    });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-approve"); await u.click(screen.getByTestId("mp-approve"));
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD); await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(release).toEqual(expect.any(Function)));
    await u.click(screen.getByTestId("reset"));
    await waitFor(() => expect(screen.queryByTestId("signin-dialog")).toBeNull());
    release();
    await screen.findByTestId("sign-in");
    expect(screen.queryByText(/Signed in with PingOne/)).toBeNull();
    expect(screen.queryByTestId("sign-in")).toBeTruthy(); // obsolete auth never restores the signed-in control
    await waitFor(() => expect(screen.queryByTestId("turn")).toBeNull());
    expect(inner.state.runs).toHaveLength(0);
    expect(inner.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(2);
  });

  test("Reset denies a pending hold before clearing, refusing to clear if the denial is rejected", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: answer.run.traceId }); return answer; } });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-deny");
    const decisions = [];
    const inner = api;
    let denying = false;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const path = String(url).split("?")[0];
      if (path === "/api/approval/decide") { const body = JSON.parse(opts.body); decisions.push(body); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: denying ? "denied" : "expired" } }) }); }
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("reset"));
    await waitFor(() => expect(decisions).toEqual([{ id: "ap-1", approved: false }]));
    expect(screen.getAllByText(/Reset kept this workspace/)).not.toHaveLength(0);
    expect(api.state.runs).toHaveLength(1);
    expect(inner.calls.some((c) => c.path === "/api/reset")).toBe(false);
    denying = true;
    await u.click(screen.getByTestId("reset"));
    await waitFor(() => expect(api.state.runs).toHaveLength(0));
    expect(decisions).toHaveLength(2);
    expect(screen.queryByTestId("mock-phone")).toBeNull();
    expect(screen.queryAllByTestId("turn")).toHaveLength(0);
  });

  test("Reset clears an unresolved approved hold without allowing its continuation or evidence to return", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: answer.run.traceId }); return answer; } });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-approve");
    const decisions = [];
    let releaseDecision = () => {};
    let releaseReset = () => {};
    let resets = 0;
    let resetRequests = 0;
    const runCalls = [];
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      const path = String(url).split("?")[0];
      if (path === "/api/run/UC1") runCalls.push(opts.body ? JSON.parse(opts.body) : {});
      if (path === "/api/reset") { resetRequests += 1; return new Promise((resolve) => { releaseReset = () => { resets += 1; api.state.runs = []; api.state.signedIn = false; resolve({ ok: true, status: 200, json: () => Promise.resolve({ reset: "ok" }) }); }; }); }
      if (path !== "/api/approval/decide") return inner(url, opts);
      const body = JSON.parse(opts.body); decisions.push(body);
      return new Promise((resolve) => { releaseDecision = () => resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: body.approved ? "approved" : "denied" } }) }); });
    });
    await u.click(screen.getByTestId("mp-approve"));
    await waitFor(() => expect(decisions).toEqual([{ id: "ap-1", approved: true }]));
    await u.click(screen.getByTestId("reset"));
    await waitFor(() => expect(decisions).toHaveLength(1));
    expect(api.state.runs).toHaveLength(1);
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(resetRequests).toBe(0);
    expect(resets).toBe(0);
    releaseDecision();
    await waitFor(() => expect(resetRequests).toBe(1));
    releaseReset();
    await waitFor(() => expect(resets).toBe(1));
    expect(decisions).toHaveLength(1, 'an approved response is already terminal, not a second denial');
    await waitFor(() => expect(api.state.runs).toHaveLength(0));
    expect(screen.queryAllByTestId("turn")).toHaveLength(0);
    expect(screen.queryByTestId("mock-phone")).toBeNull();
    expect(screen.queryByTestId("sequence-view")).toBeNull();
    expect(screen.getByTestId("evidence-starter")).toBeTruthy();
    expect(runCalls.filter((body) => body.approvalId)).toHaveLength(0);
    expect(api.state.runs).toHaveLength(0);
  });

  test("Start over drops an in-flight Real answer instead of resurrecting its turn or evidence", async () => {
    // Details is the initial and only view.
    let release;
    const answer = new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody("UC1")) }); });
    const u = await boot({ signedIn: true, runAnswer: () => answer });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-running");
    await u.click(screen.getByTestId("start-over"));
    await waitFor(() => expect(api.state.runs).toHaveLength(0));
    expect(screen.queryAllByTestId("turn")).toHaveLength(0);
    expect(screen.queryByTestId("sequence-view")).toBeNull();
    expect(screen.getByTestId("evidence-starter")).toBeTruthy();
    release();
    await waitFor(() => expect(screen.queryByTestId("turn-running")).toBeNull());
    expect(screen.queryAllByTestId("turn")).toHaveLength(0);
    expect(screen.getByTestId("evidence-column")).toBeTruthy();
    expect(screen.getByTestId("evidence-count").textContent).toBe("nothing run yet");
    expect(screen.getByTestId("evidence-starter")).toBeTruthy();
    expect(screen.queryByTestId("sequence-view")).toBeNull();
    expect(api.calls.filter((c) => c.path === "/api/runs/clear" && c.method === "POST")).toHaveLength(1);
    expect(api.state.signedIn).toBe(true);
  });

  test("New chat drops the old streamed evidence and releases the composer for a new run", async () => {
    // Details is the initial and only view.
    let release;
    const answer = new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody("UC1")) }); });
    const u = await boot({ signedIn: true, runAnswer: () => answer });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-running");
    await u.click(screen.getByTestId("new-chat"));
    expect(screen.getByTestId("composer-send")).not.toBeDisabled();
    expect(screen.getByTestId("evidence-starter")).toBeTruthy();
    expect(screen.queryByTestId("sequence-view")).toBeNull();
    expect(screen.queryAllByTestId("turn")).toHaveLength(0);
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await waitFor(() => expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(2));
    release();
    await screen.findByTestId("turn-answer");
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
  });

  test("New chat denies a pending Real hold before clearing, and keeps the conversation when that denial fails", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: answer.run.traceId }); return answer; } });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-deny");
    const decisions = [];
    let release;
    let answerDenial = false;
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/approval/decide") {
        const body = JSON.parse(opts.body); decisions.push(body);
        if (!answerDenial) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "expired" } }) });
        const state = body.approved ? "approved" : "denied";
        return new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state } }) }); });
      }
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("new-chat"));
    await waitFor(() => expect(decisions).toEqual([{ id: "ap-1", approved: false }]));
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(screen.getByTestId("mp-deny")).toBeTruthy();
    expect(api.state.runs).toHaveLength(1);
    expect(api.calls.some((c) => c.path === "/api/runs/clear" && c.method === "POST")).toBe(false);

    answerDenial = true;
    await u.click(screen.getByTestId("new-chat"));
    await waitFor(() => expect(decisions).toHaveLength(2));
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(screen.getByTestId("mp-deny")).toBeTruthy();
    expect(decisions[1]).toEqual({ id: "ap-1", approved: false });
    release();
    await waitFor(() => expect(screen.queryAllByTestId("turn")).toHaveLength(0));
    expect(screen.queryByTestId("mp-deny")).toBeNull();
    expect(api.calls.filter((c) => c.path === "/api/runs/clear" && c.method === "POST")).toHaveLength(0);
  });

  for (const operation of ["New chat", "Start over"]) {
    test(`${operation} invalidates an approval continuation before waiting for its terminal answer`, async () => {
      const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
      const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: answer.run.traceId }); return answer; } });
      await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
      await screen.findByTestId("mp-approve");
      const decisions = []; let release;
      const inner = api;
      vi.stubGlobal("fetch", (url, opts = {}) => {
        if (String(url).split("?")[0] !== "/api/approval/decide") return inner(url, opts);
        const body = JSON.parse(opts.body); decisions.push(body);
        return new Promise((resolve) => { release = () => resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: body.approved ? "approved" : "denied" } }) }); });
      });
      await u.click(screen.getByTestId("mp-approve"));
      await waitFor(() => expect(decisions).toEqual([{ id: "ap-1", approved: true }]));
      await u.click(screen.getByTestId(operation === "New chat" ? "new-chat" : "start-over"));
      expect(screen.getAllByTestId("turn")).toHaveLength(1);
      release();
      await waitFor(() => expect(screen.queryAllByTestId("turn")).toHaveLength(0));
      expect(decisions).toEqual([{ id: "ap-1", approved: true }]);
      expect(inner.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST").filter((c) => c.body.approvalId)).toHaveLength(0);
      expect(inner.calls.filter((c) => c.path === "/api/signin" && c.method === "POST")).toHaveLength(0);
      expect(screen.queryByTestId("signin-dialog")).toBeNull();
      expect(screen.queryByTestId("mock-phone")).toBeNull();
      expect(screen.getByTestId("composer-send")).not.toBeDisabled();
      expect(inner.calls.filter((c) => c.path === "/api/runs/clear" && c.method === "POST")).toHaveLength(operation === "Start over" ? 1 : 0);
    });
  }

  test("an obsolete sign-in refusal cannot overwrite a newer dialog attempt", async () => {
    const releases = [];
    const u = await boot();
    const inner = api;
    const calls = [];
    vi.stubGlobal("fetch", (url, opts = {}) => {
      calls.push({ url: String(url), opts });
      if (String(url).split("?")[0] === "/api/signin" && opts.method === "POST") return new Promise((resolve) => releases.push(() => resolve({ ok: false, status: 401, json: () => Promise.resolve({ message: "old refusal" }) })));
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("sign-in"));
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(releases).toHaveLength(1));
    await u.click(screen.getByTestId("reset"));
    await waitFor(() => expect(screen.queryByTestId("signin-dialog")).toBeNull());
    await u.click(screen.getByTestId("sign-in"));
    await screen.findByTestId("signin-password");
    releases[0]();
    await waitFor(() => expect(calls.filter((c) => c.url.split("?")[0] === "/api/signin/options")).toHaveLength(2));
    expect(calls.filter((c) => c.url.split("?")[0] === "/api/signin" && c.opts.method === "POST")).toHaveLength(1);
    expect(screen.getByTestId("signin-password")).toBeTruthy();
    expect(screen.queryByTestId("signin-error")).toBeNull();
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    expect(screen.getByTestId("signin-submit")).not.toBeDisabled();
    expect(screen.getByTestId("signin-submit").textContent).toBe("Sign in");
    expect(screen.queryByText("old refusal")).toBeNull();
  });

  test("an obsolete sign-in recovery response cannot change a newer dialog's step", async () => {
    const releases = [];
    const u = await boot();
    const inner = api;
    const calls = [];
    vi.stubGlobal("fetch", (url, opts = {}) => {
      calls.push({ url: String(url), opts });
      if (String(url).split("?")[0] === "/api/signin" && opts.method === "POST") return new Promise((resolve) => releases.push(() => resolve({ ok: true, status: 200, json: () => Promise.resolve({ next: "recovery_code", message: "old recovery" }) })));
      return inner(url, opts);
    });
    await u.click(screen.getByTestId("sign-in"));
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(releases).toHaveLength(1));
    await u.click(screen.getByTestId("reset"));
    await waitFor(() => expect(screen.queryByTestId("signin-dialog")).toBeNull());
    await u.click(screen.getByTestId("sign-in"));
    await screen.findByTestId("signin-password");
    releases[0]();
    await waitFor(() => expect(calls.filter((c) => c.url.split("?")[0] === "/api/signin/options")).toHaveLength(2));
    expect(calls.filter((c) => c.url.split("?")[0] === "/api/signin" && c.opts.method === "POST")).toHaveLength(1);
    expect(screen.getByTestId("signin-password")).toBeTruthy();
    expect(screen.queryByTestId("signin-recover-form")).toBeNull();
    expect(screen.queryByText("old recovery")).toBeNull();
  });


  test("Reset and New chat retain a usable approval when its required denial fails", async () => {
    const held = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const runCalls = [];
    const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: held.run.traceId }); return held; } });
    const inner = api;
    let failures = 2;
    const wrapped = (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/approval/decide") {
        const body = JSON.parse(opts.body);
        if (!body.approved && failures-- > 0) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: "expired" } }) });
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: body.approved ? "approved" : "denied" } }) });
      }
      return inner(url, opts);
    };
    vi.stubGlobal("fetch", wrapped);
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-approve");
    runCalls.push(inner.calls.find((c) => c.path === "/api/run/UC1" && c.method === "POST").body);
    vi.stubGlobal("fetch", (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/run/UC1" && opts.method === "POST") { const body = JSON.parse(opts.body); runCalls.push(body); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(realBody("UC1")) }); }
      return wrapped(url, opts);
    });
    await u.click(screen.getByTestId("reset"));
    await screen.findAllByText(/Reset kept this workspace/);
    await u.click(screen.getByTestId("new-chat"));
    await screen.findAllByText(/New chat kept this conversation/);
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    await u.click(screen.getByTestId("mp-approve"));
    await waitFor(() => expect(runCalls.filter((body) => body.approvalId)).toHaveLength(1));
    await screen.findByTestId("turn-answer");
    expect(runCalls).toHaveLength(2);
  });

  test("Start over clears Real history only, preserving a visitor-selected mode, the session and UI settings", async () => {
    // Details is the initial and only view.
    const u = await boot({ signedIn: true });
    await u.click(screen.getByTestId("mode-mock"));
    await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("mock"));
    await u.click(screen.getByTestId("mode-real"));
    await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("live"));
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-answer");
    await waitFor(() => expect(screen.getByTestId("uc-UC5")).toBeTruthy());
    await u.click(screen.getByTestId("uc-UC5"));
    await u.click(screen.getByTestId("steps-switch"));
    expect(api.state.runs).toHaveLength(1);
    const calls = api.calls.length;
    await u.click(screen.getByTestId("start-over"));
    await waitFor(() => expect(api.state.runs).toHaveLength(0));
    expect(api.state.signedIn).toBe(true);
    expect(api.state.mode).toBe("live");
    expect(screen.queryAllByTestId("turn")).toHaveLength(0);
    expect(screen.getByTestId("steps-switch").checked).toBe(true);
    expect(screen.getByTestId("agent-column")).toBeTruthy();
    expect(screen.getByTestId("evidence-column")).toBeTruthy();
    expect(screen.getByTestId("uc-UC5").getAttribute("aria-pressed")).toBe("true");
    await u.click(screen.getByTestId("nav-runs"));
    await screen.findByTestId("history-empty");
    expect(screen.getByTestId("who").title).toBe("Signed in as lab-demo-user");
    const clearPosts = api.calls.filter((c) => c.path === "/api/runs/clear" && c.method === "POST");
    expect(clearPosts).toHaveLength(1);
    expect(api.calls.some((c) => c.path === "/api/reset" || c.path === "/api/signout")).toBe(false);
    expect(api.calls.slice(calls).filter((c) => c.method === "POST")).toHaveLength(1);
    expect(api.calls.filter((c) => c.path === "/api/mode" && c.method === "POST").map((c) => c.body)).toEqual([{ source: "mock" }, { source: "real" }]);
    expect(api.state.runs).toHaveLength(0);
    expect(api.state.mode).toBe("live");
  });

  test("Real Start over keeps everything when denial fails, then clears after the visitor denies the hold", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: answer.run.traceId }); return answer; } });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-deny");
    expect(api.calls.find((c) => c.path === "/api/approval/start" && c.method === "POST").body).toMatchObject({ kind: "real", challengeId: "challenge-stub-1" });
    const decisions = [];
    let denied = false;
    const inner = api;
    vi.stubGlobal("fetch", (url, opts = {}) => {
      if (String(url).split("?")[0] === "/api/approval/decide") {
        const body = JSON.parse(opts.body); decisions.push(body);
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, approval: { id: body.id, state: denied ? "denied" : "expired" } }) });
      }
      return inner(url, opts);
    });
    await waitFor(() => expect(screen.getByTestId("start-over").getAttribute("aria-disabled")).toBeNull());
    await u.click(screen.getByTestId("start-over"));
    await screen.findByTestId("start-over-note");
    expect(decisions).toEqual([{ id: "ap-1", approved: false }]);
    expect(screen.getAllByTestId("turn")).toHaveLength(1);
    expect(screen.getByTestId("mp-deny")).toBeTruthy();
    expect(api.state.runs).toHaveLength(1);
    expect(api.calls.some((c) => c.path === "/api/reset")).toBe(false);

    denied = true;
    await u.click(screen.getByTestId("mp-deny"));
    await waitFor(() => expect(screen.queryByTestId("mp-deny")).toBeNull());
    await u.click(screen.getByTestId("start-over"));
    await waitFor(() => expect(screen.queryAllByTestId("turn")).toHaveLength(0));
    expect(decisions).toEqual([{ id: "ap-1", approved: false }, { id: "ap-1", approved: false }]);
    expect(decisions.every((d) => d.approved === false)).toBe(true);
    expect(api.state.runs).toHaveLength(0);
    expect(api.calls.filter((c) => c.path === "/api/runs/clear" && c.method === "POST")).toHaveLength(1);
    expect(screen.queryByTestId("mp-deny")).toBeNull();
  });
});

describe("the Sign in modal (pi.flow only)", () => {
  test("Real shows Sign in; the modal is the standard dialog with the username filled in and read-only and a password field; it posts the password to the lab server only", async () => {
    const u = await boot();
    const href = window.location.href;
    await u.click(screen.getByTestId("sign-in"));
    const dlg = await screen.findByTestId("signin-dialog");
    expect(dlg.getAttribute("role")).toBe("dialog");
    expect(within(dlg).getByTestId("fd-titlebar").textContent).toMatch(/Sign in/);
    const user = within(dlg).getByTestId("signin-username");
    expect(user.value).toBe("lab-demo-user"); expect(user.readOnly).toBe(true);
    const pw = within(dlg).getByTestId("signin-password");
    expect(pw.getAttribute("type")).toBe("password");
    expect(within(dlg).getByTestId("signin-method").textContent).toMatch(/pi\.flow.*No redirect/);
    expect(within(dlg).queryByRole("link")).toBeNull();
    await u.type(pw, PASSWORD);
    await u.click(within(dlg).getByTestId("signin-submit"));
    await waitFor(() => expect(screen.queryByTestId("signin-dialog")).toBeNull());
    expect(screen.getByTestId("who").textContent).toMatch(/lab-demo-user/);
    const posts = api.calls.filter((c) => c.path === "/api/signin" && c.method === "POST");
    expect(posts).toHaveLength(1); expect(posts[0].body).toMatchObject({ password: PASSWORD });
    expect(posts[0].body.attemptId).toMatch(/^[0-9a-f-]{36}$/);
    expect(api.calls.every((c) => c.url.startsWith("/api/")), "every call goes to this lab's own server: no redirect, no other origin").toBe(true);
    expect(window.location.href).toBe(href);
    expect(document.body.innerHTML.includes(PASSWORD)).toBe(false);
  });

  test("a wrong password shows PingOne's refusal in the dialog and clears the field; the password is never shown back", async () => {
    const u = await boot();
    await u.click(screen.getByTestId("sign-in"));
    const pw = await screen.findByTestId("signin-password");
    await u.type(pw, "wrong-one-123");
    await u.click(screen.getByTestId("signin-submit"));
    const err = await screen.findByTestId("signin-error");
    expect(err.textContent).toMatch(/did not accept the username or password.*HTTP 401/);
    expect(screen.getByTestId("signin-password").value).toBe("");
    expect(document.body.innerHTML.includes("wrong-one-123")).toBe(false);
  });

  test("a Real run before sign-in opens the dialog, and the run goes again once signed in; Sign out works", async () => {
    const u = await boot();
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    await screen.findByTestId("signin-dialog");
    await u.type(screen.getByTestId("signin-password"), PASSWORD);
    await u.click(screen.getByTestId("signin-submit"));
    await waitFor(() => expect(screen.getByTestId("outcome").textContent).toBe("REAL_PERMIT"));
    expect(api.calls.filter((c) => c.path === "/api/run/UC1")).toHaveLength(2);
    await u.click(screen.getByTestId("who"));
    await u.click(screen.getByTestId("sign-out"));
    await screen.findByTestId("sign-in");
  });
});

describe("labels (NOT RUN only) and the replies", () => {
  test("a Real run: nine hops, no REAL chip or hop-source list anywhere; tokens raw; the reply is the tool result in the Agent's voice", async () => {
    const u = await boot({ signedIn: true });
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    // One hop view (owner 2026-11-14): the Sequence draws the nine hops, and the identity provider is PingOne, not "Mock IdP", in a real run.
    expect(screen.getAllByTestId(/^row-\d+$/)).toHaveLength(9);
    expect(screen.getByTestId("sequence-view").textContent).toContain("PingOne");
    expect(screen.getByTestId("sequence-view").textContent).not.toContain("Mock IdP");
    expect(screen.queryByTestId("hop-sources")).toBeNull(); // "Where each hop ran" is gone; the data (hop.source) still says it
    expect(screen.queryByTestId("real-tag")).toBeNull();
    expect(screen.queryByTestId("real-note-tag")).toBeNull();
    expect(screen.getAllByTestId(/^row-\d+$/).map((r) => r.textContent).join(" ")).not.toMatch(/REAL|MOCK|LIVE/);
    // The Tokens view (shared token chain, read from the hops): the user, the agent (actor), exchange 1 and the delegated token, in that order;
    // the two exchange tokens name the agent in their acting chain, and none is flagged (the server marks which must carry act: run.tokens[].expectAct).
    await u.click(screen.getByTestId("evtab-tokens"));
    const cards = [1, 2, 3, 4].map((k) => screen.getByTestId(`token-card-${k}`));
    expect(screen.queryByTestId("token-card-5")).toBeNull();
    expect(cards.map((c) => /acting chain: u-1 → agent-1/.test(c.textContent))).toEqual([false, false, true, true]);
    expect(screen.queryAllByTestId(/^token-act-\d+$/)).toEqual([]);
    const turn = screen.getAllByTestId("turn").pop();
    expect(within(turn).getByTestId("turn-who").textContent).toBe("Agent");
    expect(within(turn).getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    expect(screen.getByTestId("evidence-count").textContent).toMatch(/^t · 9 hops$/);
  });

  test("a 403 from the gateway is an Authorize DENY reply; the hops after it say NOT RUN", async () => {
    const u = await boot({ signedIn: true, realAnswer: (id) => denyBody(id) });
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    const turn = screen.getAllByTestId("turn").pop();
    expect(within(turn).getByTestId("turn-who").textContent).toBe("Authorize");
    expect(within(turn).getByTestId("turn-answer-text").textContent).toMatch(/^Authorize denied this request \(HTTP 403/);
    expect(within(turn).getByTestId("turn-outcome").textContent).toBe("REAL_DENY");
    expect(screen.getByTestId("evidence-count").textContent).toBe("t · 6 hops · +3 not in this run");
  });

  test("a delegated token with no act claim stops before the gateway: the reply says so, the exchange-2 token is flagged NO act claim, the gateway hops say NOT RUN", async () => {
    const u = await boot({ signedIn: true, realAnswer: (id) => noActBody(id) });
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    const turn = screen.getAllByTestId("turn").pop();
    expect(within(turn).getByTestId("turn-who").textContent).toBe("PingOne");
    expect(within(turn).getByTestId("turn-answer-text").textContent).toMatch(/the delegated token carries no act claim: check the agent:invoke resource's act attribute/);
    expect(within(turn).getByTestId("turn-outcome").textContent).toBe("REAL_NO_ACT");
    expect(screen.getByTestId("evidence-count").textContent).toBe("t · 4 hops · +5 not in this run");
    expect(screen.getAllByTestId(/^row-\d+$/)[3].textContent).toMatch(/Exchange 2: for the gateway/);
    await u.click(screen.getByTestId("evtab-tokens"));
    expect(screen.getByTestId("token-card-3").textContent).toMatch(/acting chain: u-1 → agent-1/); // exchange 1 has act
    expect(screen.getAllByTestId(/^token-act-\d+$/).map((x) => [x.dataset.testid, x.dataset.state])).toEqual([["token-act-4", "missing"]]);
    expect(screen.getByTestId("token-act-4").textContent).toMatch(/^No act claim/);
  });

  test("an act that names nobody (an empty object, a blank or non-text sub) is shown as NO act claim, the same rule as the server's", async () => {
    // { sub: 5 } is not in this list: the server counts only a non-blank text sub as an actor, the shared token chain (actCheck) also accepts a
    // finite number. That difference is an open owner question in docs/FINAL-UI-CONVERSION.md (2026-12-06 refresh), not settled here.
    for (const act of [{}, { sub: "" }, [], "x"]) {
      const u = await boot({ signedIn: true, realAnswer: (id) => { const b = noActBody(id); b.run.tokens[3] = { ...b.run.tokens[3], raw: jwtOf({ sub: "u-1", act }), claims: { sub: "u-1", act } }; return withTokenHops(b); } });
      await u.click(screen.getByTestId("uc-UC1"));
      await runIt(u);
      await u.click(screen.getByTestId("evtab-tokens"));
      expect(screen.getAllByTestId(/^token-act-\d+$/).map((x) => [x.dataset.testid, x.dataset.state]), JSON.stringify(act)).toEqual([["token-act-4", "missing"]]);
      cleanup(); vi.unstubAllGlobals(); forgetWorkspace(); try { window.localStorage.clear(); window.sessionStorage.clear(); window.sessionStorage.setItem("aag-mode-seen-mock", "1"); window.sessionStorage.setItem("aag-mode-seen-real", "1"); } catch { /* ignore */ }
    }
  });

  test("a held call (428) is an approval card with the server's words", async () => {
    const u = await boot({ signedIn: true, realAnswer: (id) => realBody(id, { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } }) });
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    const card = screen.getByTestId("turn-approval");
    expect(card.textContent).toMatch(/REAL_HOLD.*Held for approval.*Approve or deny it on the phone/);
    expect(card.textContent).not.toMatch(/simulated|\(REAL\)/);
  });

  test("a use case the gateway cannot serve runs whole on the lab and is shown like any other run: no MOCK chip, no cannot-run-Real notice, the data still says mock", async () => {
    const u = await boot({ signedIn: true, realAnswer: (id) => mockInRealBody(id) });
    await u.click(screen.getByTestId("uc-UC1"));
    await runIt(u);
    expect(screen.queryByTestId("hop-sources")).toBeNull(); expect(screen.queryByTestId("hop-sources-why")).toBeNull();
    expect(screen.queryByTestId("mock-in-real")).toBeNull(); expect(screen.queryByTestId("turn-mock-in-real")).toBeNull();
    expect(screen.queryByTestId("mock-tag")).toBeNull(); expect(screen.queryByTestId("real-tag")).toBeNull();
    expect(screen.getByTestId("result").textContent).not.toMatch(/mock|cannot run Real|MOCK/i);
    expect(screen.getByTestId("evidence-why").textContent).not.toMatch(/mock|Real/i);
    expect(screen.getByTestId("outcome").textContent).toBe("PERMIT");
    // the run's own data is unchanged: hops are marked mock in the JSON, which is where an operator reads it
    const body = mockInRealBody("UC1").run;
    expect(body.hops.every((h) => h.source === "mock")).toBe(true);
    expect(body.realGate.real).toBe(false);
  });
});

describe("the demo guide", () => {
  test("has no 'what runs Real, what runs Mock' section in a Real-opened lab", async () => {
    const u = await boot({ signedIn: true });
    await u.click(screen.getByTestId("help-menu"));
    await u.click(screen.getByTestId("help-link"));
    const guide = await screen.findByTestId("demo-guide");
    expect(within(guide).queryByTestId("guide-real-help")).toBeNull();
    expect(guide.textContent).not.toMatch(/Runs Mock|Runs Real|mock engine|every hop says MOCK/);
  });
});

describe("the persona and the lab's inputs follow the run that will be made, not the workspace's opening mode", () => {
  const props = (uc, over = {}) => ({ uc, vertical: "banking", verticals: [{ id: "banking", label: "Appfire Platform", pack: "full" }], persona: "standard", setPersona: () => {}, personas: ["standard", "premium"], onRun: () => {}, running: false, result: null, ...over });
  const base = { id: "UC12", title: "t", track: "foundations", buyerStory: "s", pingOneSolution: "p", productRoles: {}, trigger: { type: "chip", text: "x" }, expectedOutcome: "PERMIT", needs: [], labInputs: { amount: 600 }, live: { status: "idp-only", message: "m" } };
  test("a use case the gateway serves, in a full Real lab, runs as the signed-in person: no persona, no inputs, the note says so", () => {
    render(<RunPanel {...props({ ...base, realGate: { real: true } }, { mode: "live", realLevel: "full" })} />);
    expect(screen.getByTestId("live-persona-note").textContent).toBe("This run uses the person who signed in; the persona is not used.");
    expect(screen.queryByTestId("persona")).toBeNull(); expect(screen.queryByTestId("lab-inputs")).toBeNull();
  });
  test("a use case the gateway cannot serve, in a full Real lab, runs on the lab's own steps: the persona and the inputs stay, and there is no note", () => {
    render(<RunPanel {...props({ ...base, realGate: { real: false, reason: "r" } }, { mode: "live", realLevel: "full" })} />);
    expect(screen.queryByTestId("live-persona-note")).toBeNull();
    expect(screen.getByTestId("persona")).toBeTruthy(); expect(screen.getByTestId("lab-inputs")).toBeTruthy();
  });
  test("the identity-provider-only path says it reaches the identity provider only", () => {
    render(<RunPanel {...props({ ...base, realGate: { real: false, reason: "r" } }, { mode: "live", realLevel: "idp-only" })} />);
    expect(screen.getByTestId("live-persona-note").textContent).toBe("This run reaches the identity provider only; the persona is not used.");
    expect(screen.queryByTestId("persona")).toBeNull();
  });
});

describe("the sidebar's gateway line", () => {
  test("is not drawn while the page is on Real: a placeholder host would read as the gateway a run calls", async () => {
    await boot();
    expect(screen.queryByTestId("gateway-status")).toBeNull();
  });
});

describe("edited Agent instructions", () => {
  test("are sent with a run whatever the workspace's opening mode; the server decides which runs obey them", async () => {
    const u = await boot({ signedIn: true });
    await u.click(screen.getByTestId("uc-UC1"));
    await u.click((await screen.findByTestId("instructions")).querySelector("summary"));
    await u.click(screen.getByTestId("instructions-preset-poisoned"));
    await runIt(u);
    const posts = api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST");
    expect(posts).toHaveLength(1);
    expect(typeof posts[0].body.instructions).toBe("string");
    expect(screen.getByTestId("instructions-note").textContent).toMatch(/not on a run made as the signed-in person/);
  });
});
