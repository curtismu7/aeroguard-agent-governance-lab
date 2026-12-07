import "./labActors.js";
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, lazy, Suspense } from "react";
import UseCasePicker from "./components/UseCasePicker";
import RunPanel from "./components/RunPanel";
import RunObs, { headOf } from "./components/RunObs.jsx";
import DiagramView from "./components/DiagramView";
import ExtraPage from "./components/ExtraPage";
import RunHistory from "./components/RunHistory";
import TalkTrack from "./components/TalkTrack";
import { casesFor } from "./demoCases";
import AgentRunLayout from "./agent-run/AgentRunLayout.jsx";
import { ConsumerBar, ConsumerStarter } from "./clean/Consumer.jsx"; // MOCK (mock/clean-first): one consumer-style agent in both views
import Site from "./clean/Site.jsx";
import { readJSON, stepsKey, writeJSON } from "./agent-run/agentPlacement";
import TurnSteps from "./agent-run/TurnSteps.jsx";
import SharedAgentColumn from "./agent-run/AgentColumn.jsx";
import useRevealedHops from "./agent-run/useRevealedHops.js";
import { nowOf } from "./agent-run/nowLine.js";
import { governanceOf } from "./agent-run/governance.js";
import AgentColumn, { Starters, statusOf } from "./components/AgentColumn";
import EvidenceColumn from "./agent-run/EvidenceColumn.jsx";
import FullPageEvidence from "./components/FullPageEvidence";
import QuickConfig from "./components/QuickConfig";
import { SET_KEY, activeSet, promptsInSet, savedSet } from "./demoSet";
import SetupSidebar, { VerticalSelect } from "./components/SetupSidebar";
import Rail from "./rail/Rail";
import { getJson, postJson, postJsonStream, resetWorkspace } from "./api";
import { LAB_MARK, LAB_NAME, LAB_TAG } from "./labTitle.js";
import { DEFAULT_VERTICAL, EXTRAS, OWN_TOOL_VERTICALS, focusHop, holdWords, newTraceparent, notRunText, pickFullPack, ranCount, setUseCaseTitles, titleOfUc } from "./lib";
import { matchPrompt, pickStands, reasoningOf } from "./chat";
import { isHandoff } from "./handoff";
const opensApp = (p) => p.route === "Hand off";
import { decisionOf } from "./decision";
import { narrowedChip } from "./fare";
import { plainHops, plainRun } from "./plainTitles";
import { Tag } from "./evidence/Tag";
import { verticalHeading } from "./components/AgentColumn";
import { FARE_PHONE_APPROVED } from "./fare";
import { cleanConfig, loadConfig, saveConfig } from "./quickConfig";
import { workspaceId } from "./workspace";
import { loadResume, saveResume, takeReturn } from "./resume";
import "./top-menu/top-menu.css";
import VerifyMark from "./components/VerifyMark.jsx";
import DemoGuide from "./components/DemoGuide";
import AgendaSteps from "./components/AgendaSteps";
import ComparePage from "./components/ComparePage";
import AgentInstructions from "./components/AgentInstructions";
import Turn from "./components/Turn";
import DecisionCard from "./components/DecisionCard";
import PrivilegePanel from "./components/PrivilegePanel";
import Json from "./components/TokenJson.jsx";
import HopCaption from "./components/HopCaption";
import { GoDeeper } from "./components/HandoffCard";
import { HandoffSummary, Why } from "./components/EvidenceExtras";
import PresenterDialog from "./components/PresenterDialog";
import { DEMO_GUIDE, promptGroups, promptsOfStep } from "./demoGuide";
import MockPhone from "./components/MockPhone";
import SignInDialog from "./components/SignInDialog";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu.jsx";
import StoryToggle, { storyKey } from "./story/StoryToggle.jsx";
import ModeModal from "./mode-modal/ModeModal.jsx";
// Story mode is loaded only when the viewer switches it on, so the page in Demo mode does not pay for it.
const StoryRoot = lazy(() => import("./StoryRoot.jsx"));
// If the Story chunk cannot load (a stale file name, the network) the shell bar must survive: Demo mode is never taken down by Story.
class StoryBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? (
    <div className="story-bar" role="alert" data-testid="story-error">
      <span className="story-msg">Story could not load. Reload the page and try again.</span>
    </div>
  ) : this.props.children; }
}
export const STORY_PREFIX = "appfire";
// The lab-proxy prefix the lab is served under: the shared kit keys remembered choices (column width, steps, Run record) by it.
export const LAB_ID = "/pingair-agent-governance/";
import "./top-menu/top-menu.css";
import "./layout.css";

// The nav holds the agent's own areas only. An extra page joins the "More" menu beside it when a run of a use case that opens it succeeds, and
// Reset removes it (one menu, so the shell bar stays one row however many extra pages are open).
export const BASE_NAV = [
  { id: "agent", label: "Agent" },
  { id: "runs", label: "Run history" },
  { id: "diagram", label: "Diagram" },
  { id: "talk", label: "Talk track" },
];
const EXTRA_PREFIX = "page-";
// Full-page evidence views of the agent area (#sequence, #reel, #compare): the nav keeps Agent selected.
export const FULL_PAGES = ["sequence", "reel", "compare"];
// Talk-track entry ids shown under the step bar on the pages other than Agent; on the Agent page the notes are the entries whose `step` is the current walkthrough step.
const PRESENTER_TALK = { runs: ["audit", "honesty"], diagram: ["say-first"], talk: [], extra: ["honesty"] };
const THEME_KEY = "cal.theme";
const THEMES = [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]];

const FONT_KEY = "aag-font-step";
const savedTheme = () => { try { const t = window.localStorage.getItem(THEME_KEY); return THEMES.some(([id]) => id === t) ? t : "auto"; } catch { return "auto"; } };
const applyTheme = (t) => { const root = document.documentElement; if (t === "light" || t === "dark") root.setAttribute("data-theme", t); else root.removeAttribute("data-theme"); };
const viewFromHash = () => window.location.hash.replace("#", "");
// fare: the Human approval page tells how a risky write is held and released; on the airline pack it opens only for a run that actually held (a booking that was
// allowed or narrowed has nothing held to show).
const askedAPerson = (run) => (run.hops || []).some((h) => ["step-up", "tool-held", "ciba-authorize"].includes(h.kind) && h.verdict !== "skip");
const resultKey = (id, vertical, persona, mode) => `${id}|${vertical}|${persona}|${mode}`;
export const MODE_LINES = {
  mock: "Mock: the lab simulates the run. The back-end platform, HIVE, is represented and never called. Thresholds, personas and amounts are the lab's own (lab-invented); the use cases come from the AI-DEMO2 catalog.",
  real: "Real: the configured PingOne and other configured hosts may answer. HIVE is represented and never called; many use cases still run lab-invented steps, thresholds, personas and amounts in the lab.",
  hosted: "Mock (hosted copy): HIVE is represented and never called, thresholds, personas and amounts are lab-invented, and no tenant or live system is reached.",
};

export function AgentNav({ current, extraKey, extraNav, onSelect }) {
  const generated = useId().replace(/[^a-zA-Z0-9]/g, "");
  const navRef = useRef(null);
  // Before the sheet parent is detected, each copy has its generated id; afterwards the desktop's public
  // aria-labelledby stays `tab-*` and the phone copy keeps its unique prefix. No duplicate ids on first render.
  const [phone, setPhone] = useState(null);
  useLayoutEffect(() => { setPhone(Boolean(navRef.current?.closest(".sheet"))); }, []);
  const id = phone === null ? `initial-tab-${generated}` : phone ? `phone-tab-${generated}` : "tab";
  const keyNav = (e, i) => {
    const forward = e.key === "ArrowDown" || e.key === "ArrowRight";
    if (!forward && e.key !== "ArrowUp" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = BASE_NAV[(i + (forward ? 1 : BASE_NAV.length - 1)) % BASE_NAV.length];
    onSelect(next.id);
    e.currentTarget.closest(".shell-nav__list")?.querySelector(`[data-nav="${next.id}"]`)?.focus();
  };
  return <nav ref={navRef} className="shell-nav" aria-label="Agent areas">
    <div role="tablist" aria-orientation="horizontal" className="shell-nav__list" data-testid="nav">
      {BASE_NAV.map((n, i) => <button key={n.id} id={`${id}-${n.id}`} data-nav={n.id} role="tab" type="button" aria-selected={current === n.id} aria-controls={current === n.id ? "agent-tabpanel" : undefined} tabIndex={current === n.id || (extraKey && i === 0) ? 0 : -1} onClick={() => onSelect(n.id)} onKeyDown={(e) => keyNav(e, i)} data-testid={`nav-${n.id}`}>{n.label}</button>)}
    </div>
    {extraNav.length > 0 && <label className="shell-more"><span className="sr-only">More pages</span><select id={`${id}-more`} value={extraKey ? current : ""} aria-controls={extraKey ? "agent-tabpanel" : undefined} onChange={(e) => { if (e.target.value) onSelect(e.target.value); }} data-testid="nav-more"><option value="">More ({extraNav.length})</option>{extraNav.map((n) => <option key={n.id} value={n.id} data-testid={`nav-${n.id}`}>{n.label}</option>)}</select></label>}
  </nav>;
}

export default function App() {
  // Resume (sessionStorage per workspace, ids and shown text only; see resume.js), read once before the first render, and ONLY when the page
  // loads with a valid ?returned=<known app>&uc=<id> (Back from a hand-off). A plain load or reload starts fresh, as before.
  const [back] = useState(() => takeReturn());
  // MOCK (mock/clean-first): a plain reload resumes the chat too (owner 2026-12-07); in Mock the last run is rebuilt for the evidence (below).
  const [resumed] = useState(() => loadResume(workspaceId()));
  const [info, setInfo] = useState(null);
  const [story, setStory] = useState(null);
  const [mode, setMode] = useState(null);
  const [modeSettings, setModeSettings] = useState(null);
  const [modeMsg, setModeMsg] = useState("");
  const [modeFailed, setModeFailed] = useState(false);
  const [vertical, setVertical] = useState(resumed?.vertical || DEFAULT_VERTICAL);
  const [persona, setPersona] = useState(resumed?.persona || "standard");
  const [catalog, setCatalog] = useState(null);
  const [prompts, setPrompts] = useState([]);
  const [setChoice, setSetChoiceState] = useState(savedSet); // "demo": only the eight cases of today's demo; "all": every use case (the whole catalog stays loaded either way)
  const setSetChoice = (c) => { setSetChoiceState(c); try { window.localStorage.setItem(SET_KEY, c); } catch { /* storage blocked */ } };
  const [instrConfig, setInstrConfig] = useState(null); // the default instructions, the presets and the override phrases (GET /api/instructions)
  const [instrEdit, setInstrEdit] = useState(null); // the edited instructions, or null while the default is in use
  const [selectedId, setSelectedId] = useState(resumed?.selectedId ?? null);
  const [results, setResults] = useState({});
  const [running, setRunning] = useState(false);
  const [opened, setOpened] = useState({});
  const [last, setLast] = useState(null);
  const [runCount, setRunCount] = useState(0);
  const [storyOn, setStoryOn] = useState(false);
  const [toggleKey, setToggleKey] = useState(0);
  const [view, setView_] = useState(viewFromHash());
  const [theme, setThemeState] = useState(savedTheme);
  const [fontStep, setFontStep] = useState(() => { try { return window.localStorage.getItem(FONT_KEY) || "M"; } catch { return "M"; } });
  useEffect(() => { applyFontSize(fontStep); try { window.localStorage.setItem(FONT_KEY, fontStep); } catch { /* storage blocked */ } }, [fontStep]);
  const [cfg, setCfg] = useState(() => loadConfig(workspaceId()));
  const [qcOpen, setQcOpen] = useState(false);
  const [evView, setEvView] = useState("sequence"); // the evidence view on show: Sequence first (criterion 26), not remembered
  const [turns, setTurns] = useState(resumed?.turns || []);
  // MOCK (mock/clean-first): the page opens on the clean chat; "Show details" shows today's agent UI on the same state. ?details=1 opens on the details.
  // The start view is a build setting (VITE_START_VIEW=details opens on the details; the tests set it), then the tab remembers the visitor's choice.
  const [clean, setClean] = useState(() => {
    const start = import.meta.env.VITE_START_VIEW === "details" ? "details" : "clean";
    try {
      if (new URLSearchParams(window.location.search).has("details")) return false;
      const kept = window.sessionStorage.getItem("aag-view");
      return (kept === "clean" || kept === "details" ? kept : start) === "clean";
    } catch { return start === "clean"; }
  });
  useEffect(() => { try { window.sessionStorage.setItem("aag-view", clean ? "clean" : "details"); } catch { /* storage blocked: the view lasts for this page only */ } }, [clean]);
  // MOCK: the clean side opens on the airline's site with the agent docked in a corner; Expand = the full-page clean chat. ?full=1 opens on that.
  const [look, setLook] = useState(() => { try { return new URLSearchParams(window.location.search).has("full") ? "full" : "site"; } catch { return "site"; } });
  const [panelOpen, setPanelOpen] = useState(true);
  // MOCK: "Show each step" starts OFF here (the kit's default is ON when there is no evidence column). Once the visitor flips it, their choice is kept.
  useState(() => { if (readJSON(stepsKey(LAB_ID), (v) => typeof v === "boolean", null) === null) writeJSON(stepsKey(LAB_ID), false); return null; });
  const [selHop, setSelHop] = useState(null);
  const [several, setSeveral] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [resetSignal, setResetSignal] = useState(0);
  const [resetMsg, setResetMsg] = useState("");
  const [error, setError] = useState(null);
  // Full Real (owner, 2026-11-10): who is signed in for this workspace, the Sign in dialog, and the run that waits for the sign-in.
  const [signin, setSignin] = useState(null);
  const [signOpen, setSignOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  // The talk track floats over every tab (owner 2026-11-13): opening the talk tab opens it; it stays open while you
  // demo on other tabs, until you close the dialog itself. select() opens it; the dialog's own close unopens.
  const [talkOpen, setTalkOpen] = useState(false);
  const [guideRunning, setGuideRunning] = useState(null); // the use case a guide step's Run button started
  const [comparePreset, setComparePreset] = useState(null); // the pair a guide step's Compare button opened the Compare page at
  const [agendaStep, setAgendaStep] = useState(0); // the walkthrough step shown in presenter mode (demoGuide.js)
  // The mock phone (owner 2026-11-13): opens when a run holds for approval — a REAL_HOLD with the gateway's challenge,
  // or a mock HITL/step-up hold. kind real = the approval is recorded with the SE HITL service and the run is retried
  // with the verified receipt; kind mock = the approval discharges the lab's simulated obligation.
  const [phoneApproval, setPhoneApproval] = useState(null);
  const pendingRun = useRef(null);
  const runRef = useRef(null);
  const runSeq = useRef(0);
  const turnSeq = useRef(resumed?.turns.length || 0);
  useEffect(() => { saveResume(workspaceId(), { turns, selectedId, vertical, persona }); }, [turns, selectedId, vertical, persona]);
  // Back from a hand-off: the chat above is already restored and the address bar cleaned (takeReturn); select the use case and add a short
  // note, unless the last turn is already that same note.
  useEffect(() => {
    if (!back) return;
    setSelectedId(back.uc);
    const said = `Back from ${back.app}`;
    setTurns((ts) => (ts.length && ts[ts.length - 1].status === "note" && ts[ts.length - 1].said === said ? ts : [...ts, { id: ++turnSeq.current, status: "note", said }]));
  }, [back]);

  const presenter = cfg.presenter;
  const setPresenter = useCallback((f) => setCfg((c) => ({ ...c, presenter: typeof f === "function" ? f(c.presenter) : f })), []);
  useEffect(() => { saveConfig(workspaceId(), cfg); }, [cfg]);
  useEffect(() => { applyTheme(theme); }, [theme]);
  const setTheme = (t) => { setThemeState(t); try { window.localStorage.setItem(THEME_KEY, t); } catch { /* storage blocked */ } };

  // The lab opens in the mode the server derived (Real when it is fully configured). If the server does not answer, the mode stays unknown and the page says so.
  const loadMode = useCallback(() => getJson("/api/mode").then((m) => { setMode(m.mode); setModeSettings(m); setModeFailed(false); }, () => setModeFailed(true)), []);
  useEffect(() => { getJson("/api/info").then(setInfo, (e) => setError(e.message)); loadMode(); }, [loadMode]);
  // Mock | Real (owner 2026-11-29: "no real mode — wire it"): the shell gains the mode switch the server already
  // serves (POST /api/mode {source}). Hidden in the hosted build (mock only, owner rule) and while /api/info has not
  // answered; a refused Real (409) shows the server's words in the status line, never a silent fallback.
  const hostedBuild = info?.hosted === true;
  const [modeBusy, setModeBusy] = useState(false);
  const chooseMode = async (source) => {
    if (modeBusy || hostedBuild) return;
    setModeBusy(true);
    const res = await postJson("/api/mode", { source }).catch(() => ({ ok: false, body: {} }));
    setModeBusy(false);
    if (res.ok) { await loadMode(); setModeMsg(source === "real" ? "Real mode: runs make the real calls." : "Mock mode: the lab's own controls answer."); }
    else setModeMsg(res.body?.message || res.body?.detail || "The mode switch was refused.");
  };
  // A resumed vertical id the server no longer has (a removed stub, a deploy in between) falls back to the default; the failed loads of the stale id are cleared.
  useEffect(() => { if (info?.verticals && !info.verticals.some((v) => v.id === vertical)) { setVertical(DEFAULT_VERTICAL); setError(null); } }, [info]); // eslint-disable-line react-hooks/exhaustive-deps
  const realLevel = info?.real?.level ?? null;
  const loadSignin = useCallback(() => getJson("/api/signin").then(setSignin, () => setSignin(null)), []);
  useEffect(() => { if (realLevel === "full") loadSignin(); }, [realLevel, loadSignin]);
  // The llama.cpp brain: is it configured, and (only once the visitor has picked it) does the model answer. The plain call touches no model.
  const [brainInfo, setBrainInfo] = useState(null);
  useEffect(() => { getJson(`/api/brain${cfg.brain === "llama" ? "?check=1" : ""}`).then(setBrainInfo, () => setBrainInfo({ configured: false, available: false, message: "The server did not answer." })); }, [cfg.brain]);

  // The story (banner, talk track, cast) comes from a full vertical; a stub has none, so the last good story stays.
  const verticalInfo = info?.verticals.find((v) => v.id === vertical);
  useEffect(() => {
    if (info && verticalInfo?.pack !== "full") return undefined;
    let live = true;
    getJson(`/api/story?vertical=${encodeURIComponent(vertical)}`).then((j) => { if (live) setStory(j); }, (e) => { if (live && e.status !== 501) setError(e.message); });
    return () => { live = false; };
  }, [vertical, info]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true; // a late catalog for a vertical the visitor has already left is dropped
    getJson(`/api/usecases?vertical=${encodeURIComponent(vertical)}`).then((j) => { if (live) setCatalog(j); }, (e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [vertical]);
  useEffect(() => {
    let live = true; // the agent's instructions for this vertical; an edit made for another vertical is dropped (it names that vertical's money)
    setInstrConfig(null); setInstrEdit(null);
    getJson(`/api/instructions?vertical=${encodeURIComponent(vertical)}`).then((j) => { if (live) setInstrConfig(j); }, () => {});
    return () => { live = false; };
  }, [vertical]);
  useEffect(() => {
    let live = true; // What to type for this vertical; a failure leaves the list empty (the catalog error already speaks for a dead server)
    setPrompts([]);
    getJson(`/api/prompts?vertical=${encodeURIComponent(vertical)}`).then((j) => { if (live) setPrompts(Array.isArray(j.prompts) ? j.prompts : []); }, () => {});
    return () => { live = false; };
  }, [vertical]);
  useEffect(() => {
    let live = true;
    getJson("/api/runs").then((j) => { if (live) setSessions((j.runs || []).slice(-6).reverse()); }, () => {});
    return () => { live = false; };
  }, [runCount]);
  useEffect(() => {
    const on = () => setView_(viewFromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    const on = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Cmd/Ctrl+P is the browser's print, not presenter mode
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P") setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [setPresenter]);

  const extras = Object.keys(opened).filter((k) => Object.hasOwn(EXTRAS, k));
  const extraNav = extras.map((k) => ({ id: `${EXTRA_PREFIX}${k}`, label: EXTRAS[k].label, extra: true }));
  const nav = [...BASE_NAV, ...extraNav];
  const page = FULL_PAGES.includes(view) ? view : null;
  const current = page ? "agent" : nav.some((n) => n.id === view) ? view : "agent"; // a hash for a page that is not open falls back to the agent
  const select = (id) => { const sheetOpen = document.querySelector('[data-testid="menu-button"][aria-expanded="true"]'); sheetOpen?.click(); setView_(id); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } if (sheetOpen) queueMicrotask(() => document.getElementById("main")?.focus()); };
  // The talk track floats over every tab (owner 2026-11-13): selecting the talk tab opens it; it stays open across
  // tabs while you demo, until the dialog itself is closed.
  useEffect(() => { if (current === "talk") setTalkOpen(true); }, [current]);

  const allUc = catalog?.tracks.flatMap((t) => t.usecases) || [];
  setUseCaseTitles(allUc); // the words for each use case, for the places that only hold an id
  // A restored turn holds a use case id only; it gets the use case back from this vertical's catalog (another vertical's turn stays text only).
  const shownTurns = turns.map((t) => (t.restored && !t.uc && t.ucId && t.vertical === vertical ? { ...t, uc: allUc.find((u) => u.id === t.ucId) } : t));
  const uc = allUc.find((u) => u.id === selectedId) || null;
  const personas = info?.personas || ["standard", "premium"];
  const result = uc ? results[resultKey(uc.id, vertical, persona, mode)] : null;
  // Live sequence (owner 2026-11-28): while a streamed run is in flight, liveRun holds the hops so far as a partial run
  // object, so the evidence column and the full-page sequence draw each hop the moment it happens. The finished run
  // replaces it; a partial run never reaches results, history, the decision card or a turn.
  const [liveRun, setLiveRun] = useState(null);
  const evRun = liveRun || (result?.ok ? result.body.run : null);
  // The tokens the server says must name their actor (run.tokens[].expectAct, the exchange tokens of a Real run): the shared token chain flags one
  // that does not ("No act claim"). Matched by the raw token, which the server also puts in that step's response.
  const actRaw = new Set((evRun?.tokens || []).filter((t) => t.expectAct && typeof t.raw === "string").map((t) => t.raw));
  const expectAct = (t) => Boolean(t.raw) && actRaw.has(t.raw);
  // The shared evidence column's paced reveal (docs/AGENT-RUN-ADOPTION-GUIDE.md §7): a fresh run plays hop by hop; the
  // streamed hops are already in liveRun, the hook reveals them; an old result re-shown (a persona or use-case switch)
  // appears at once. A served held hop is terminal: answering the phone starts a new run with its own key.
  // The run key: one per run, and a streamed run's finished answer gets its own (a NEW key), so the hook shows the
  // finished hops at once instead of leaving the partial reveal of the streamed slice in place.
  const runKey = `${resultKey(uc?.id || "", vertical, persona, mode)}${liveRun ? "" : `:${runCount}`}`;
  // A streamed run's hops already arrive in real time (owner 2026-11-28): show each the moment it lands (animate false).
  // A run delivered whole (the mock engine's one JSON answer) plays paced by the hook; a run only re-shown shows at once.
  const animate = liveRun ? false : Boolean(result?.ok && last?.run === result.body.run);
  const live = useRevealedHops({ hops: evRun?.hops || [], runKey: evRun ? runKey : "none", animate, holds: "terminal" });
  useEffect(() => { if (live.last) setSelHop(live.last.n); }, [live.revealed, runKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (live.done) setSelHop(focusHop(evRun)); }, [live.done]); // eslint-disable-line react-hooks/exhaustive-deps
  // The Why line above the evidence tabs: how the turn that made this run chose its use case, then what the run did (the chat shows the reply only).
  const evTurn = evRun ? [...turns].reverse().find((t) => t.result?.ok && t.result.body.run === evRun) : null;
  const why = evRun && uc ? reasoningOf(evTurn ? { ...evTurn, uc } : { uc, how: "picked" }, evRun) : null;
  const cast = story?.cast || {};
  const demoIds = activeSet(cast, setChoice); // the eight while "Today's demo" is on, else null (everything)
  const promptsShown = promptsInSet(prompts, demoIds);
  const userId = persona === "premium" ? cast.castUser2 : cast.castUser;
  const verticals = info?.verticals || [];
  const stub = verticalInfo ? verticalInfo.pack !== "full" : false;
  // The What-to-type picker's groups (the shared column's drop-down): the prompts grouped by walkthrough step, then the rest,
  // then the ones that open their own app (the lab's own grouping, demoGuide.js promptGroups).
  const { groups: wtGroups, more: wtMore } = promptGroups(promptsShown, { fare: Boolean(cast.castFareRule) });
  const wtStep = presenter ? DEMO_GUIDE[agendaStep] || DEMO_GUIDE[0] : null;
  const wtMine = wtStep ? promptsOfStep(wtStep.id, promptsShown, { fare: Boolean(cast.castFareRule) }) : [];
  const wtPickerList = wtStep ? wtMine : [...wtGroups.flatMap((g) => g.items), ...wtMore];
  const wtPick = (p) => ({ id: p.uc, text: p.text, onPick: () => say(p.text, "chip") });
  const wtGroupsAll = [
    ...(wtStep
      ? [{ label: `Step ${DEMO_GUIDE.findIndex((g) => g.id === wtStep.id) + 1} · ${wtStep.short}`, items: wtMine.map(wtPick) }]
      : [...wtGroups.map((g) => ({ label: `${g.n} · ${g.short}`, items: g.items.map(wtPick) })), { label: "More prompts", items: wtMore.filter((p) => !opensApp(p)).map(wtPick) }]),
    { label: "Opens its own app", items: wtMore.filter(opensApp).map(wtPick) },
  ].filter((g) => g.items.length);
  // The verdict banner's outcome, in the shared column's three words (the lab's own decisionOf supplies word and reason).
  const complete = Boolean(evRun) && !live.playing && !live.held; // the panels wait for the finished run, not the reveal (the sequence still draws hop by hop)
  const d = complete && evRun ? decisionOf(evRun) : null;
  const bannerOutcome = (dec) => ({ allowed: "PERMIT", denied: "DENY", escalated: "HOLD" }[dec.verdict] || null);

  // A use case whose lab inputs name a persona (UC21 needs premium) selects it, so the first Run gives the result the page shows and the README promises.
  const personaFor = (u) => { const needs = u?.labInputs?.persona; return needs && personas.includes(needs) ? needs : null; };
  const pick = (id) => {
    setSelectedId(id);
    setSelHop(null);
    const u = allUc.find((x) => x.id === id);
    const needs = personaFor(u);
    if (needs) setPersona(needs);
    // A hand-off picked from the list answers in the conversation, the same way a typed prompt does: the reasoning and the hand-off card.
    if (u && isHandoff(u)) { const tid = ++turnSeq.current; setTurns((ts) => [...ts, { id: tid, said: `${u.title} (picked from the list)`, uc: u, vertical, how: "picked", status: "handoff" }]); }
    // One column (phones, tablets): bring the answer into view, the hand-off reply for a hand-off, else the use case panel.
    setTimeout(() => {
      if (!window.matchMedia?.("(max-width: 900px)").matches) return;
      const target = u && isHandoff(u) ? [...document.querySelectorAll('[data-testid="turn"]')].pop() : runRef.current;
      target?.scrollIntoView?.({ block: "start" });
    }, 0);
  };

  const patchTurn = (id, patch) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  // One run of use case `u`. `turn` (optional) is the chat exchange it answers; `who` overrides the persona when the use case names one.
  // Exit in the Story bar: back to Demo, remembered, and ?story=1 dropped from the address so a reload stays in Demo.
  const leaveStory = useCallback(() => {
    try { localStorage.setItem(storyKey(STORY_PREFIX), "demo"); } catch { /* not remembered */ }
    try { const u = new URL(window.location.href); if (u.searchParams.has("story")) { u.searchParams.delete("story"); window.history.replaceState(null, "", u); } } catch { /* no address to tidy */ }
    setToggleKey((k) => k + 1);
  }, []);

  const startRun = async (u, turn = null, who = persona, extra = null) => {
    if (!u || running) return;
    const mine = ++runSeq.current;
    const key = resultKey(u.id, vertical, who, mode);
    const tid = turn?.reuseId ?? (turn ? ++turnSeq.current : null); // MOCK: reuseId rebuilds a restored turn's run in place
    if (turn && !turn.reuseId) setTurns((ts) => [...ts, { id: tid, uc: u, vertical, status: "running", ...turn }]);
    if (turn?.reuseId) patchTurn(tid, { status: "running", restored: false });
    setRunning(true);
    window.dispatchEvent(new CustomEvent("paad:run-start")); // Story's host watches these two events (shared story contract)

    // A typed or chip turn tells the server what was said and which brain actually picked the use case ("llama" only when llama.cpp did;
    // a fallback is "scripted"). A picked or previewed run sends neither.
    const typed = turn && turn.how !== "picked" ? { said: String(turn.said).slice(0, 400), brain: turn.how === "llm" ? "llama" : "scripted" } : {};
    // Stream the run (owner 2026-11-28): the page asks for NDJSON so the sequence draws hop by hop while the run works.
    // The server streams only a full Real run; everything else arrives as one JSON answer and behaves exactly as before.
    // While hops land, liveRun draws them; the done line's run is authoritative and replaces the partial one.
    setLiveRun(null);
    const streamedHops = [];
    const res = await postJsonStream(`/api/run/${encodeURIComponent(u.id)}`, { vertical, persona: who, ...typed, ...(instrEdit !== null ? { instructions: instrEdit } : {}), ...(extra ?? {}) }, { traceparent: newTraceparent() }, (hop) => {
      streamedHops.push(hop);
      if (mine !== runSeq.current) return;
      setLiveRun((prev) => ({ ...(prev || { useCase: { id: u.id, title: u.title }, vertical, hops: [], tokens: [] }), hops: plainHops(streamedHops) }));
    }, ).then((r) => (r.ok && r.body?.run ? { ...r, body: { ...r.body, run: plainRun(r.body.run) } } : r)) // criterion 22: plain step titles on the page
      .catch(() => ({ ok: false, status: 0, body: { error: "network", detail: "The server did not answer. Is it running?" } }));
    if (mine !== runSeq.current) return; // a Reset or a newer run took over
    setRunning(false);
    setLiveRun(null); // the finished run (or the refusal) replaces the live hops
    window.dispatchEvent(new CustomEvent("paad:run-end", { detail: { ok: res.status < 500 } })); // a 4xx answer still completed (the rows show it)
    // Real runs as the person: no sign-in yet opens the Sign in dialog, and the run goes again once it succeeds.
    if (res.status === 401 && res.body?.error === "sign_in_required") { pendingRun.current = { u, turn: turn ? { said: turn.said, how: turn.how, source: turn.source } : null, who }; setSignOpen(true); }
    // A use case the gateway cannot serve runs wholly on the lab's own engine; this refusal only happens when that engine is not available here (the server's words, shown as they are).
    if (res.status === 403 && res.body?.error === "mock_in_real_refused") setModeMsg(res.body.detail);
    setResults((r) => ({ ...r, [key]: res }));
    setRunCount((n) => n + 1);
    if (tid) patchTurn(tid, { status: "done", result: res, restored: false });
    if (res.ok) {
      const run = res.body.run;
      setLast({ run, ucId: u.id });
      setSelHop(focusHop(run));
      if (run.kind !== "live" && Object.hasOwn(EXTRAS, u.opens) && !(run.fareRule && u.opens === "approval" && !askedAPerson(run))) setOpened((o) => ({ ...o, [u.opens]: { run, uc: u } }));
      // A hold opens the mock phone. Real: the server session carries the gateway's challenge; Mock: the lab mints one.
      const hold = run.outcome === "REAL_HOLD" && run.challenge ? "real"
        : ["HITL_REQUIRED", "STEP_UP", "REAL_HOLD"].includes(run.outcome) ? "mock" : null;
      if (hold) {
        postJson("/api/approval/start", {
          kind: hold, tool: run.real?.tool || (OWN_TOOL_VERTICALS.includes(vertical) ? u.tool : null) || u.primaryTool || null, // the pack's own tool name only where its pack is not the catalog's (software, airline); the other three keep the catalog name
          amount: (run.booking?.fareStaged ? null : run.booking?.fare) ?? (run.real?.tool === "create_transfer" ? 300 : null), // fare: an airline booking shows the fare the rule judged
          description: holdWords(run.outcome),
          ...(hold === "real" ? { challengeId: run.challenge } : {}),
          // Which service minted the challenge (the server's own words, a fixed pair): the phone answers it there.
          ...(hold === "real" && ["se", "local"].includes(run.provider) ? { provider: run.provider } : {}),
        }).then((r) => { if (r.ok && mine === runSeq.current) setPhoneApproval(r.body.approval); }).catch(() => {}); // a Start over or a newer run in between keeps the phone shut
      } else setPhoneApproval(null);
    }
  };
  const run = () => startRun(uc, { said: `Run “${uc?.title}” (picked from the list)`, how: "picked" });

  // MOCK (mock/clean-first): after a reload, Mock only, the last restored turn runs again in place so Show details has its evidence. The run is never
  // stored (resume.js); a Mock run is the lab's own deterministic engine. Real never re-runs (it would act again), and a hold is not re-opened.
  const rebuilt = useRef(false);
  useEffect(() => {
    if (rebuilt.current || !mode || !catalog || running) return;
    rebuilt.current = true;
    if (mode === "live") return;
    const t = turns[turns.length - 1];
    if (!t?.restored || t.status !== "done" || t.refused || !t.ucId || t.vertical !== vertical) return;
    if (["HITL_REQUIRED", "STEP_UP", "REAL_HOLD"].includes(t.outcome)) return;
    const u = allUc.find((x) => x.id === t.ucId);
    if (u && !isHandoff(u)) startRun(u, { reuseId: t.id, said: t.said, how: t.how, source: t.source });
  }, [mode, catalog, running]); // eslint-disable-line react-hooks/exhaustive-deps

  // The mock phone decided. On a REAL approval, retry the held use case with the approved session id — the server
  // swaps in the gateway challenge and the verified receipt discharges the consent obligation.
  const onPhoneDecided = (state) => {
    setPhoneApproval((p) => (p ? { ...p, state } : p));
    if (state !== "approved" || phoneApproval?.kind !== "real" || !last?.ucId || running) return;
    const u = allUc.find((x) => x.id === last.ucId);
    if (u) startRun(u, null, personaFor(u) || persona, { approvalId: phoneApproval.id });
  };

  // The demo guide's Run button: select the use case (which also sets the persona it needs), run it in the agent column.
  const talkRun = (step, uc) => {
    if (!step || !uc) return;
    guideRun({ uc });
  };
  // A guide step's Compare button: the Compare page (always Mock) at a named pair. The page is keyed by the pair, so a second button remounts it at that pair.
  const guideCompare = (step) => {
    if (!step?.preset) return;
    const at = DEMO_GUIDE.findIndex((g) => g.id === step.stepId);
    if (at >= 0) setAgendaStep(at);
    setComparePreset(step.preset);
    select("compare");
  };
  // The talk track's eight cases (the airline pack): Run opens the case the way the Demo guide's buttons do; a link jumps to a lab view the presenter points at.
  const caseRun = (c) => {
    if (c.compare) { guideCompare({ preset: c.compare, stepId: c.stepId }); return; }
    if (c.history) { const at = DEMO_GUIDE.findIndex((g) => g.id === c.stepId); if (at >= 0) setAgendaStep(at); select("runs"); return; }
    guideRun({ uc: c.uc, stepId: c.stepId });
  };
  const caseLink = (l, c) => {
    const at = DEMO_GUIDE.findIndex((g) => g.id === c.stepId);
    if (l.kind === "agenda") { if (at >= 0) setAgendaStep(at); setPresenter(true); if (current !== "agent" || page) select("agent"); }
    else if (l.kind === "guide") setGuideOpen(true);
    else if (l.kind === "runs") select("runs");
    else if (l.kind === "compare") guideCompare({ preset: l.preset, stepId: c.stepId });
  };
  const guideRun = (step) => {
    if (!step?.uc) return;
    const at = DEMO_GUIDE.findIndex((g) => g.id === step.stepId);
    if (at >= 0) setAgendaStep(at);
    const u = allUc.find((x) => x.id === step.uc);
    if (current !== "agent" || page) select("agent"); // a run started from the guide or the talk track shows in the Agent column
    if (u && isHandoff(u)) {
      // A use case another app handles (the third-party call, for one) still runs here for the walkthrough, answered in the chat, without the hand-off card.
      setSelectedId(u.id); setSelHop(null); setGuideRunning(u.id);
      startRun(u, { said: `“${u.title}” (run from the walkthrough)`, how: "picked", walkthrough: true }, personaFor(u) || persona).finally(() => setGuideRunning(null));
      return;
    }
    pick(step.uc);
    if (!u) return;
    setGuideRunning(step.uc);
    startRun(u, null, personaFor(u) || persona).finally(() => setGuideRunning(null));
  };

  // The brain picks one use case of this vertical's What to type list, and the engine runs it. Scripted matches the words here. llama.cpp asks the
  // server, which returns only an id from that list (or a reason); when it cannot answer, Routing decides: Fallback uses Scripted and says so,
  // LLM only says so and runs nothing. Neither brain ever writes the answer.
  const [picking, setPicking] = useState(false);
  const busy = running || picking;
  // A pick in flight is dropped when the chat is reset, a new chat starts or the vertical changes: its answer belongs to the old context.
  const pickSeq = useRef(0);
  const dropPick = () => { pickSeq.current += 1; setPicking(false); };
  useEffect(() => { dropPick(); }, [vertical]);
  const answer = (said, source, m, brainNote) => {
    const u = m ? allUc.find((x) => x.id === m.uc) : null;
    if (!u) { const id = ++turnSeq.current; setTurns((ts) => [...ts, { id, said, status: "nomatch", source, brainNote }]); return; }
    const who = personaFor(u) || persona;
    setSelectedId(u.id); setSelHop(null); setPersona(who);
    if (isHandoff(u)) { const id = ++turnSeq.current; setTurns((ts) => [...ts, { id, said, uc: u, vertical, how: m.how, status: "handoff", source, brainNote }]); return; }
    startRun(u, { said, how: m.how, source, brainNote }, who);
  };
  const say = async (text, source) => {
    if (busy) return;
    const said = String(text).slice(0, 400);
    if (stub) return answer(said, source, null);
    if (cfg.brain !== "llama") return answer(said, source, matchPrompt(said, prompts, { strictNumbers: Boolean(cast.castFareRule) })); // fare: the airline pack never runs the staged fare for a different typed number
    const mine = ++pickSeq.current;
    setPicking(true);
    const res = await postJson("/api/brain/pick", { vertical, text: said }).catch(() => ({ ok: false, body: {} }));
    if (mine !== pickSeq.current) return; // a Reset, a new chat or another vertical took over
    setPicking(false);
    const b = res.ok ? res.body : { ok: false, message: res.body?.message || "The server did not answer." };
    const picked = b.ok && b.uc ? prompts.find((p) => p.uc === b.uc) : null;
    // fare: on the airline pack a model pick of a booking prompt is held to the same number guard as a typed match (the staged fare never stands in for a typed one).
    if (picked && !pickStands(said, picked.text, { strictNumbers: Boolean(cast.castFareRule) })) return answer(said, source, null, "llama.cpp picked a booking whose number is not the one you typed, so nothing ran.");
    if (picked) return answer(said, source, { uc: b.uc, how: "llm" });
    if (b.ok) return answer(said, source, null, "llama.cpp found no use case on this list for those words.");
    const why = `llama.cpp brain unavailable: ${b.message || "no reason given"}`;
    if (cfg.routing === "llm-only") return answer(said, source, null, `${why} Routing is LLM only, so nothing ran.`);
    const m = matchPrompt(said, prompts, { strictNumbers: Boolean(cast.castFareRule) }); // fare:
    return answer(said, source, m, `${why} Used the Scripted brain instead.`);
  };
  const preview = (turn) => { setSelectedId(turn.uc.id); startRun(turn.uc, { said: `Preview “${turn.uc.title}” here`, how: "picked", preview: true }); };
  const onHop = (turn, n) => {
    if (turn?.uc && turn.uc.id !== selectedId) setSelectedId(turn.uc.id);
    setSelHop(n ?? (turn?.result?.ok ? focusHop(turn.result.body.run) : null)); // See evidence (no hop): the run's own focus hop
    if (!["sequence", "reel"].includes(evView)) setEvView("sequence");
    setQcOpen(false);
  };

  // Reset: the server clears this workspace's mode and runs; results, the chat, extra pages and the diagram go back to the start.
  const reset = useCallback(async () => {
    runSeq.current += 1;
    setInstrEdit(null);
    dropPick();
    setRunning(false);
    const ok = await resetWorkspace().catch(() => false);
    setResults({}); setOpened({}); setLast(null); setTurns([]); setSelHop(null); setRunCount((n) => n + 1); setModeMsg("");
    setResetSignal((n) => n + 1);
    if (viewFromHash().startsWith(EXTRA_PREFIX)) select("agent");
    await loadMode();
    if (realLevel === "full") loadSignin();
    setResetMsg(ok ? "Reset: your workspace's runs, results, the chat, extra pages and the diagram are back to the start." : "Reset failed on the server; the view was cleared anyway.");
  }, [loadMode, loadSignin, realLevel]);

  // Start over (criterion 25): a held call (the phone, pending) is denied first, never approved; then the run in flight is dropped and the chat,
  // the evidence, the results and the selection are cleared, and Story ends when it was on. The workspace's runs on the server stay (Reset does that).
  const phonePending = phoneApproval?.state === "pending";
  const denyHeld = useCallback(async () => {
    const p = phoneApproval;
    if (!p || p.state !== "pending") return true;
    const r = await postJson("/api/approval/decide", { id: p.id, approved: false }, {}).catch(() => ({ ok: false }));
    // Only a confirmed denial counts: an approval that landed first, or a hold the service let expire, is not a denial (Start over then clears nothing).
    if (!r.ok || r.body?.approval?.state !== "denied") return false;
    setPhoneApproval(null);
    return true;
  }, [phoneApproval]);
  const startOver = useCallback(({ story: storyWasOn } = {}) => {
    runSeq.current += 1;
    dropPick();
    setRunning(false); setLiveRun(null); setPhoneApproval(null);
    setTurns([]); setResults({}); setLast(null); setSelHop(null); setSelectedId(null); setEvView("sequence");
    if (storyWasOn) leaveStory();
  }, [leaveStory]); // eslint-disable-line react-hooks/exhaustive-deps -- dropPick and the setters only touch refs and state

  const signedIn = Boolean(signin?.signedIn);
  const afterSignIn = (body) => {
    setSignOpen(false);
    setSignin((s) => ({ ...(s || {}), signedIn: true, user: body.user }));
    setModeMsg(`Signed in with PingOne (pi.flow) as ${body.user?.name || "the demo user"}.`);
    const p = pendingRun.current; pendingRun.current = null;
    if (p?.u) startRun(p.u, p.turn, p.who);
  };
  const signOut = async () => { await postJson("/api/signout", {}).catch(() => null); pendingRun.current = null; loadSignin(); setModeMsg("Signed out."); };

  // The hosted copy retains its server-rendered disclosure placeholder until React loads.
  const hosted = info?.hosted === true;
  const extraKey = current.startsWith(EXTRA_PREFIX) ? current.slice(EXTRA_PREFIX.length) : null;
  const sayNotes = (story?.talkTrack || []).filter((t) => (current === "agent" ? t.step === DEMO_GUIDE[agendaStep]?.id : (PRESENTER_TALK[extraKey ? "extra" : current] || []).includes(t.id)));
  const verticalLabel = verticalInfo?.label || vertical;
  const verticalSelect = <VerticalSelect vertical={vertical} verticals={verticals} onChange={setVertical} />;
  const lastTurn = shownTurns[shownTurns.length - 1];
  const showHandoff = Boolean(uc && isHandoff(uc) && !evRun);
  const consumerPrompts = promptsShown.filter((p) => !isHandoff(allUc.find((x) => x.id === p.uc) || {}));
  const agentEl = (<SharedAgentColumn
                  agent={{ initials: <img className="avatar__mark" src="branding/ping-logo.png" alt="" />, name: cast.castAgent || "agent", actingFor: `${userId || "the customer"} · ${cast.castBrand || verticalLabel}` }}
                  now={nowOf(live)}
                  status={busy ? "running" : phonePending ? "held" : statusOf(lastTurn)}
                  starter={clean ? <ConsumerStarter user={userId} prompts={consumerPrompts} busy={busy} onPick={(text) => say(text, "starter")} />
                    : <Starters agent={cast.castAgent} brand={cast.castBrand} prompts={promptsShown} typeAndSend={(text, how) => say(text, how === "llm" ? "llm" : "starter")} stub={!promptsShown.length} step={wtStep} person={cast.castPerson} fare={Boolean(cast.castFareRule)} />}
                  turns={shownTurns.map((t) => ({ ...t, working: t.status === "running" }))}
                  renderTurn={(t, { showSteps } = {}) => {
                    // MOCK: with the steps off the turn acts like a consumer assistant: the Ping mark dances until the run is revealed, then the answer.
                    const thinking = !showSteps && t.id === shownTurns[shownTurns.length - 1]?.id && Boolean(t.result?.ok) && live.playing;
                    const chip = t.result?.ok && !thinking ? narrowedChip(t.result.body.run) : null; // fare: a narrowed booking is never silent
                    const steps = t.status === "running" ? live.shown : t.result?.ok ? (t.result.body.run.hops || []).filter((h) => h.verdict !== "skip") : [];
                    return (
                      <React.Fragment key={t.id}>
                        <Turn turn={t} onHop={onHop} onPreview={preview} userId={userId} running={busy} stepsNode={showSteps && steps.length > 0 ? <TurnSteps steps={steps} /> : null} thinking={thinking} />
                        {chip ? <li className="narrowed" data-testid="turn-narrowed"><Tag state="info">{chip}</Tag></li> : null}
                      </React.Fragment>
                    );
                  }}
                  scrollKey={shownTurns.map((t) => `${t.id}${t.status || ""}${t.result ? (t.result.ok ? "ok" : "err") : ""}`).join("|")}
                  picker={stub || !wtGroupsAll.length ? null : {
                    heading: wtStep ? `What to type · Step ${DEMO_GUIDE.findIndex((g) => g.id === wtStep.id) + 1} · ${wtStep.short} · ${verticalHeading(vertical, verticalLabel)}` : `What to type · ${verticalHeading(vertical, verticalLabel)}`,
                    label: wtStep ? `Prompts for step ${DEMO_GUIDE.findIndex((g) => g.id === wtStep.id) + 1} (${wtMine.length})` : `Pick a prompt (${wtPickerList.length})`,
                    groups: wtGroupsAll,
                  }}
                  foot={stub ? <p className="muted" data-testid="wtt-stub">{verticalHeading(vertical, verticalLabel)}: no demo pack yet. {pickFullPack(verticals)} to chat.</p> : null}
                  composer={{ kind: "chat", onSubmit: (text) => say(text, "typed"), running: busy, maxLength: 400, placeholder: stub ? "No demo pack for this vertical yet" : `Type what a ${cast.castPerson || "customer"} would say` }} />);
  const layoutProps = { labId: LAB_ID, onStartOver: startOver, denyHeld, heldAt: "the approval phone", onAnswer: () => document.querySelector('[data-testid="mp-allow"], [data-testid="mp-deny"]')?.focus() };
  if (clean && look === "site") {
    // The airline site, with the SAME agent element docked in a corner panel.
    return (
      <div className="app ca-page ca-site-page">
        <Site brand={cast.castBrand} user={userId} prompts={consumerPrompts} busy={busy} modeLabel={mode ? (mode === "live" ? "Real" : "Mock") : null} theme={theme} onTheme={setTheme}
          onAsk={(text) => { setPanelOpen(true); say(text, "starter"); }} onDetails={() => setClean(false)} onExpand={() => setLook("full")}
          open={panelOpen} onOpen={(v) => setPanelOpen(v !== false)}>
          <div className="ca" data-view="panel">
            <AgentRunLayout {...layoutProps} agent={agentEl} evidence={null} />
          </div>
        </Site>
        <SignInDialog isOpen={signOpen} username={signin?.username} onClose={() => { setSignOpen(false); pendingRun.current = null; }} onSignedIn={afterSignIn} />
        {phoneApproval && <MockPhone approval={phoneApproval} onDecided={onPhoneDecided} onClose={() => {}} approvedSentence={phoneApproval.kind !== "real" && last?.run?.fareRule ? FARE_PHONE_APPROVED : undefined} />}
      </div>
    );
  }
  if (clean) {
    // The same conversation, runs and approval phone as the details view, and the SAME agent element: only the page around it differs.
    return (
      <div className="app ca-page">
        <ConsumerBar brand={cast.castBrand} modeLabel={mode ? (mode === "live" ? "Real" : "Mock") : null} theme={theme} onTheme={setTheme} onDetails={() => setClean(false)} onShrink={() => setLook("site")} />
        <div className="ca" data-view="clean">
          <AgentRunLayout {...layoutProps} agent={agentEl} evidence={null} />
        </div>
        <SignInDialog isOpen={signOpen} username={signin?.username} onClose={() => { setSignOpen(false); pendingRun.current = null; }} onSignedIn={afterSignIn} />
        {phoneApproval && <MockPhone approval={phoneApproval} onDecided={onPhoneDecided} onClose={() => {}} approvedSentence={phoneApproval.kind !== "real" && last?.run?.fareRule ? FARE_PHONE_APPROVED : undefined} />}
      </div>
    );
  }
  return (
    <div className="app" data-presenter={presenter ? "true" : undefined} data-text={cfg.text}>
      <button type="button" className="skip" onClick={() => document.getElementById("main")?.focus()} data-testid="skip">Skip to the main content</button>
      <ModeModal mode={info && mode ? (mode === "live" ? "real" : "mock") : null} lines={{ mock: info?.hosted ? MODE_LINES.hosted : MODE_LINES.mock, real: MODE_LINES.real }} suppress={storyOn} storageKey="aag-mode" />
      <header className="shell-bar">
        <div className="shell-brand">
          <span className="shell-logo" aria-hidden="true" data-testid="brand-mark">{LAB_MARK}</span>
          <h1 className="shell-name shell-brand__text"><span className="shell-brand__name">{LAB_NAME}</span> <span className="shell-brand__tag">{LAB_TAG}</span></h1>
        </div>
        <>
          <TopMenu
            {...(!hostedBuild && mode ? { mode: { value: mode === "live" ? "real" : "mock", onChange: chooseMode, realAvailable: modeSettings?.live === "allowed", realHint: modeSettings?.liveReason || "Real is not configured. Mock keeps working." } } : {})}
            theme={{ value: theme, onChange: setTheme }}
            fontSize={{ value: fontStep, onChange: setFontStep }}
            present={{ active: presenter, onToggle: () => setPresenter((v) => !v), label: "Presenter (P)" }}
            talkTrack={{ active: talkOpen, onToggle: () => setTalkOpen((v) => !v) }}
            help={{ onClick: () => setGuideOpen(true), label: "Demo guide" }}
            shelfUrl={info?.shelfUrl || undefined}
            version={info?.version || null}
            onReset={reset}
            showSignIn={mode === "live" && realLevel === "full"}
            signedIn={{ subject: signedIn ? (signin?.user?.name || "demo user") : null, onSignIn: () => setSignOpen(true), onSignOut: signOut }}
            extra={<VerifyMark id="pingair-agent-governance-lab" headers={() => ({ "x-workspace": workspaceId() })} />}
          >
            {!presenter && <><AgentNav current={current} extraKey={extraKey} extraNav={extraNav} onSelect={select} /><span className="shell-lab-tools"><button type="button" className="tbtn tbtn--squeeze hide-sm ca-back" onClick={() => setClean(true)} data-testid="clean-view" title="Back to the consumer assistant (same conversation)"><svg className="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" width="1.25em" height="1.25em"><path d="M4 5h16v11H9l-5 4z" /></svg><span className="tbtn__label">Consumer view</span></button><StoryToggle key={`sheet-${toggleKey}`} prefix={STORY_PREFIX} onChange={setStoryOn} /><button type="button" className="tbtn tbtn--icon" title="Quick Config" aria-label="Quick Config" aria-expanded={qcOpen} onClick={() => { setQcOpen((v) => !v); if (page || current !== "agent") select("agent"); }} data-testid="qc-open"><svg className="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" width="1.25em" height="1.25em"><path d="M4 7h16M4 17h16M8 4v6m8 4v6" /></svg></button></span></>}
          </TopMenu>
          {storyOn ? (
            <StoryBoundary onExit={leaveStory}>
              <Suspense fallback={null}>
                <StoryRoot mode={mode === "live" ? "real" : "mock"} ready onExit={leaveStory} prefix={STORY_PREFIX} />
              </Suspense>
            </StoryBoundary>
          ) : null}
          {/* The opening mode is the server's; tests and scripts read it here (no words) and switch it with POST /api/mode. */}
          <span hidden aria-hidden="true" data-testid="mode" data-mode={mode || ""} />
        </>
      </header>
      <div className="statusline">
        <span className="chip" data-testid="workspace">Workspace: {workspaceId()}</span>
        {(modeMsg || modeFailed) && <p className="notice" role="status" data-testid="mode-msg">{modeMsg || "Server did not answer."}</p>}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{resetMsg}</p>
      <main className="content" id="main" tabIndex={-1}>
        <div id="agent-tabpanel" role="tabpanel" aria-labelledby={extraKey ? "tab-more" : `tab-${current}`} aria-label={BASE_NAV.find((item) => item.id === current)?.label || (extraKey ? "More pages" : "Agent")}>
          {error && <p className="app-error" role="alert">Could not load the lab ({error}). Is the server running?</p>}
          {/* Presenter mode's walkthrough, notes and hop caption float in their own window, never in the agent column or above the evidence (criterion 26). */}
          <PresenterDialog open={presenter} onClose={() => setPresenter(false)}>
            {/* The Setup rail is hidden in presenter mode: the agent's instructions (Default and Poisoned presets, a demo beat) come along here. */}
            {current === "agent" && !page && <AgentInstructions config={instrConfig} text={instrEdit} onText={setInstrEdit} />}
            <AgendaSteps step={agendaStep} onStep={(i) => setAgendaStep(Math.max(0, Math.min(DEMO_GUIDE.length - 1, i)))} onRun={guideRun} onCompare={guideCompare} activeUc={guideRunning} cast={cast} prompts={prompts} only={Boolean(demoIds)} />
            {sayNotes.length > 0 && (
              <aside className="say" data-testid="presenter-say" aria-label="Talk track">
                {sayNotes.map((t) => <p key={t.id}><strong>{t.title}.</strong> {t.say}</p>)}
              </aside>
            )}
            {current === "agent" && !page && (evRun?.hops || []).length > 0 && <HopCaption hops={evRun.hops} selected={selHop} onSelect={setSelHop} />}
          </PresenterDialog>
          {current === "agent" && page === "compare" && <ComparePage key={`${comparePreset || "first"}${demoIds ? "-demo" : ""}`} vertical={vertical} startPreset={comparePreset} cast={cast} prompts={prompts} only={Boolean(demoIds)} onBack={() => { setComparePreset(null); select("agent"); }} />}
          {current === "agent" && page && page !== "compare" && (
            <FullPageEvidence page={page} onPage={select} onBack={() => select("agent")} catalog={catalog} selectedId={selectedId} failed={!catalog && !!error}
              onPickRun={(id) => { pick(id); const u = allUc.find((x) => x.id === id); startRun(u, null, personaFor(u) || persona); }}
              run={evRun} running={running} selHop={selHop} onSelect={setSelHop} verticalSelect={verticalSelect} />
          )}
          {current === "agent" && !page && (
            <div className="agno" data-several={several ? "true" : undefined}>
              {!presenter && (
                <Rail storageKey="aag.setup" label="Setup" defaultCollapsed>
                <SetupSidebar onNewChat={() => { dropPick(); setTurns([]); setSelHop(null); }} host={mode !== "live" || (realLevel === "full" && uc?.realGate?.real === false) ? cast.castHost : null} several={several} setSeveral={setSeveral} agent={cast.castAgent}
                  vertical={vertical} verticals={verticals} onVertical={setVertical} sessions={sessions} onSession={pick}
                  brain={cfg.brain} brainInfo={brainInfo} onBrain={(b) => setCfg((c) => ({ ...c, brain: b }))}
                  demoSet={casesFor(cast) ? { choice: setChoice, onChoice: setSetChoice, total: catalog?.total } : null}>
                  <UseCasePicker catalog={catalog} selectedId={selectedId} onPick={pick} failed={!catalog && !!error} keep={demoIds || several ? (u) => (!demoIds || demoIds.has(u.id)) && (!several || isHandoff(u)) : null} />
                  {/* The agent's instructions are a setting: they sit with the use-case list (setup), not in the chat (criterion 26, teaching off the demo view). */}
                  <AgentInstructions config={instrConfig} text={instrEdit} onText={setInstrEdit} />
                </SetupSidebar>
                </Rail>
              )}
              <div className="ca" data-view="details" style={{ display: "contents" }}>
              <AgentRunLayout
                {...layoutProps}
                agent={agentEl}
                evidence={qcOpen ? (
                  <QuickConfig id="quick-config" config={cfg}
                    brainInfo={brainInfo} onBrain={(b) => setCfg((c) => ({ ...c, brain: b }))} onRouting={(r) => setCfg((c) => ({ ...c, routing: r }))}
                    onText={(t) => setCfg((c) => ({ ...c, text: t }))} onPresenter={setPresenter}
                    onReset={() => setCfg(cleanConfig(null))} onClose={() => { setQcOpen(false); document.querySelector('[data-testid="qc-open"]')?.focus(); }} />
                ) : (
                  <EvidenceColumn
                    hops={evRun?.hops || []}
                    shown={live.shown}
                    holds="terminal"
                    started={live.revealed > 0}
                    selected={selHop}
                    onSelect={setSelHop}
                    onCloseDetail={() => setSelHop(null)}
                    working={live.playing || (running && !evRun)}
                    JsonView={Json}
                    onReplay={live.replay}
                    saveTurns={shownTurns.filter((t) => t.result?.ok && t.result.body?.run === evRun).slice(-1)}
                    decision={complete && d && bannerOutcome(d) ? { outcome: bannerOutcome(d), text: d.reason } : null}
                    count={live.revealed > 0 && live.revealed < (evRun?.hops || []).length ? undefined : evRun ? `${evRun.useCase?.title} · ${ranCount(evRun.hops || [])} hops${notRunText(evRun.hops || [])}` : undefined}
                    hint="Click a step, an actor or a tool-call pill for its full detail."
                    view={evView}
                    onView={setEvView}
                    runKey={runKey}
                    real={mode === "live"}
                    expectAct={expectAct}
                    tokenKinds={["sign-in", "actor-token", "token-exchange", "a2a-exchange-1", "a2a-exchange-2", "consent"]}
                    headerExtra={<><button type="button" onClick={() => select("compare")} data-testid="open-compare" title="Two runs side by side: what is decided differently">Compare</button><button type="button" onClick={() => select("sequence")} data-testid="full-sequence" title="The sequence view on a page of its own">Full page</button></>}
                    replace={showHandoff ? <HandoffSummary uc={uc} catalog={catalog} vertical={vertical} userId={userId} /> : undefined}>
                    {complete && evRun && <DecisionCard run={evRun} />}
                    {complete && evRun && <PrivilegePanel run={evRun} />}
                    {complete && evRun && uc && evRun.useCase?.id === uc.id && <GoDeeper uc={uc} vertical={vertical} userId={userId} />}
                    {complete && evRun && <Why steps={why} testId="evidence-why" />}
                    {uc && (
                      <details className="ucpanel" open ref={runRef} data-testid="uc-panel">
                        <summary>{uc.title}: inputs, persona, Run and the raw result</summary>
                        <RunPanel uc={uc} vertical={vertical} verticals={verticals} persona={persona} setPersona={setPersona} personas={personas} onRun={run} running={busy} result={result} mode={mode} realLevel={realLevel} />
                      </details>
                    )}
                    {uc && <RunObs head={result ? headOf(result.body) : null} loading={busy} />}
                  </EvidenceColumn>
                )} />
              </div>
            </div>
          )}
          {current === "runs" && <RunHistory refresh={runCount} />}
          {current === "diagram" && <DiagramView vertical={vertical} resetSignal={resetSignal} lastRun={last} />}
          {talkOpen && story && <TalkTrack talk={story.talkTrack} onRun={talkRun} activeUc={guideRunning} cases={casesFor(cast)} cast={cast} prompts={prompts} onCase={caseRun} onLink={caseLink} onClose={() => { setTalkOpen(false); if (current === "talk") select("agent"); }} />}
          {current === "talk" && !story && <p className="muted">{error ? "The talk track could not be loaded." : "Loading..."}</p>}
          {extraKey && opened[extraKey] && <ExtraPage opens={extraKey} entry={opened[extraKey]} />}
        </div>
      </main>
      <SignInDialog isOpen={signOpen} username={signin?.username} onClose={() => { setSignOpen(false); pendingRun.current = null; }} onSignedIn={afterSignIn} />
      <DemoGuide isOpen={guideOpen} onClose={() => setGuideOpen(false)} onRun={guideRun} onCompare={(s) => { setGuideOpen(false); guideCompare(s); }} activeUc={guideRunning} catalog={catalog} cast={cast} prompts={prompts} only={Boolean(demoIds)} />
      {phoneApproval && <MockPhone approval={phoneApproval} onDecided={onPhoneDecided} onClose={() => {}} approvedSentence={phoneApproval.kind !== "real" && last?.run?.fareRule ? FARE_PHONE_APPROVED : undefined} />}
    </div>
  );
}

