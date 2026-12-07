// Full Real in the page (owner, 2026-11-10): the standard Sign in modal (pi.flow only, no redirect, the username filled in, the password typed),
// NOT RUN per skipped hop (no REAL, MOCK or LIVE label anywhere: owner 2026-11-16), and the replies the real servers' answers map to.
import { afterEach, describe, expect, test, vi } from "vitest";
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
afterEach(() => { cleanup(); vi.unstubAllGlobals(); forgetWorkspace(); window.history.replaceState(null, "", "/"); try { window.localStorage.clear(); window.sessionStorage.clear(); window.sessionStorage.setItem("aag-mode-seen-mock", "1"); window.sessionStorage.setItem("aag-mode-seen-real", "1"); } catch { /* ignore */ } });

describe("consumer views in Real", () => {
  test("one allowed Real run appears on the site, the full page and details without a second run POST", async () => {
    window.history.replaceState(null, "", "/?full=1");
    const u = await boot({ signedIn: true });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-answer");
    expect(document.querySelector(".ca-view").getAttribute("data-ca-view")).toBe("full");
    expect(screen.getByTestId("turn-answer-text").textContent).toMatch(/balance 1200\.5/);
    await u.click(screen.getByTestId("ca-back-to-site"));
    expect(document.querySelector(".ca-view").getAttribute("data-ca-view")).toBe("site");
    expect(screen.getByTestId("site-panel")).toBeTruthy();
    expect(screen.getAllByTestId("agent-column")).toHaveLength(1);
    await u.click(screen.getByTestId("extra-view-switch"));
    expect(document.querySelector(".ca-view").getAttribute("data-ca-view")).toBe("details");
    expect(screen.getAllByTestId(/^row-\d+$/)).toHaveLength(9);
    expect(screen.getAllByTestId("turn-answer")).toHaveLength(1);
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(1);
    expect(api.calls.every((c) => c.url.startsWith("/api/")), "the stub page contacts no unexpected host").toBe(true);
  });

  test("a reload restores Real shown text only, with no sign-in POST and no run POST", async () => {
    window.history.replaceState(null, "", "/?full=1");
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
    expect(within(screen.getByTestId("turn")).queryByText("REAL_PERMIT")).toBeNull();
    expect(screen.getByTestId("turn-said").textContent).toBe("show my balance");
    await u.click(screen.getByTestId("extra-view-switch"));
    expect(within(screen.getByTestId("turn")).getByText("REAL_PERMIT")).toBeTruthy();
    expect(api.calls.filter((c) => c.path === "/api/run/UC1" && c.method === "POST")).toHaveLength(1);
    expect(api.calls.slice(calls).filter((c) => c.method === "POST")).toHaveLength(0);
    expect(api.calls.slice(calls).some((c) => c.path === "/api/signin" && c.method === "POST")).toBe(false);
    expect(window.sessionStorage.getItem("agent-run.chat:/pingair-agent-governance/")).not.toMatch(/eyJ/);
  });

  test("a held or working turn is never restored for a later reload", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => answer });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-approval");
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

  test("Start over clears Real history only, preserving a visitor-selected mode, the session and UI settings", async () => {
    window.history.replaceState(null, "", "/?full=1");
    const u = await boot({ signedIn: true });
    await u.click(screen.getByTestId("mode-mock"));
    await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("mock"));
    await u.click(screen.getByTestId("mode-real"));
    await waitFor(() => expect(screen.getByTestId("mode").getAttribute("data-mode")).toBe("live"));
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("turn-answer");
    await u.click(screen.getByTestId("extra-view-switch"));
    await waitFor(() => expect(document.querySelector(".ca-view").getAttribute("data-ca-view")).toBe("details"));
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
    expect(document.querySelector(".ca-view").getAttribute("data-ca-view")).toBe("details");
    expect(screen.getByTestId("uc-UC5").getAttribute("aria-pressed")).toBe("true");
    await u.click(screen.getByTestId("nav-runs"));
    await screen.findByTestId("history-empty");
    expect(screen.getByTestId("who").title).toBe("Signed in as lab-demo-user");
    expect(api.calls.filter((c) => c.path === "/api/runs/clear" && c.method === "POST")).toHaveLength(1);
    expect(api.calls.some((c) => c.path === "/api/reset" || c.path === "/api/signout")).toBe(false);
    expect(api.calls.slice(calls).filter((c) => c.method === "POST")).toHaveLength(1);
  });

  test("Real Start over keeps everything when denial fails, then clears after the visitor denies the hold", async () => {
    const answer = realBody("UC1", { stopAt: 6, outcome: "REAL_HOLD", reply: { who: "Authorize", approval: { head: "Held for approval", body: "The gateway holds this call. Approve or deny it on the phone." } } });
    const u = await boot({ signedIn: true, realAnswer: () => { if (!api.state.runs.length) api.state.runs.push({ seq: 1, id: "UC1", outcome: "REAL_HOLD", traceId: answer.run.traceId }); return answer; } });
    await u.type(screen.getByTestId("composer-input"), "show my balance{Enter}");
    await screen.findByTestId("mp-deny");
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
    expect(posts).toHaveLength(1); expect(posts[0].body).toEqual({ password: PASSWORD });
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
