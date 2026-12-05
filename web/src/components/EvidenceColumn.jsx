import { AIRLINE } from "../brand/airlineBrand.js";
import { Fragment, useEffect, useRef, useState } from "react";
import "../agent-run/agent-run.css";
import { useAgentFold } from "../agent-run/AgentRunLayout";
import SequenceView from "../evidence/SequenceView";
import CallLine from "../evidence/CallLine";
import MovieReel from "../evidence/MovieReel";
import TopologyView from "../agent-run/TopologyView";
import TokensView from "../agent-run/TokensView";
import FullScreen from "../agent-run/FullScreen";
import PingSpinner from "../agent-run/PingSpinner";
import { saveRun } from "../agent-run/runFile";
import { actorOf, laneVar } from "../evidence/lanes";
import StepDetail from "./StepDetail";
import { appsOf, handoffCarry, routeOf } from "../handoff";
import { HANDOFF_WHY } from "../chat";
import { visible } from "../safeText";

// Why this run went the way it did: how the use case was chosen, then what the run did (chat.js reasoningOf). The chat shows only the reply.
export function Why({ steps, testId }) {
  if (!steps?.length) return null;
  return (
    <div className="evwhy" data-testid={testId}>
      <p className="kicker">Why</p>
      <ol className="steps">{steps.map((s, i) => <li key={i}><span className="steps__n">Step {i + 1}</span> {visible(s)}</li>)}</ol>
    </div>
  );
}

// The hand-off summary the evidence column shows while a Hand off use case is selected and has not been previewed.
export function HandoffSummary({ uc, catalog, vertical, userId }) {
  const all = (catalog?.tracks || []).flatMap((t) => t.usecases);
  const n = (f) => all.filter((u) => f(routeOf(u).route)).length;
  const mine = appsOf(routeOf(uc));
  const same = all.filter((u) => routeOf(u).route === "Hand off" && appsOf(routeOf(u)).some((a) => mine.includes(a)));
  return (
    <section className="evsum" aria-label="Hand-off" data-testid="handoff-summary">
      <Why steps={HANDOFF_WHY(uc)} testId="handoff-why" />
      <ul className="card-grid evsum__cards">
        <li className="card card--ok"><h3>Runs here · {n((r) => r === "Here" || r === "Here + go deeper")}</h3><p className="muted">One agent decides.</p></li>
        <li className="card"><h3>Hands off · {n((r) => r === "Hand off")}</h3><p className="muted">Opens its own standalone app, same tab.</p></li>
        <li className="card card--neutral"><h3>Guides · {n((r) => r === "Guide")}</h3><p className="muted">Learning pages and scripts, no lab yet.</p></li>
      </ul>
      <div className="evsum__carry">
        <div>
          <p className="kicker">Carried in the link</p>
          <dl className="kv">
            {(handoffCarry(uc.id, vertical, userId) || []).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd className="mono">{v}</dd></Fragment>)}
          </dl>
        </div>
        <div>
          <p className="kicker">Never carried</p>
          <ul className="plain"><li>tokens</li><li>secrets or keys</li><li>cookies</li></ul>
        </div>
      </div>
      <p className="kicker">Everything this lab hands to {mine.map((a, i) => <Fragment key={a}>{i ? " or " : ""}<code>{a}</code></Fragment>)}</p>
      <ul className="evsum__list">{same.map((u) => <li key={u.id} data-current={u.id === uc.id ? "true" : undefined}>{vertical !== AIRLINE.vertical && <><span className="mono">{u.id}</span> </>}{u.title}</li>)}</ul>
      <p className="muted">Open goes in this tab; this chat is kept. This app does not check whether the other one is running (no outbound calls). If it does not load, start it from the Shelf.</p>
    </section>
  );
}

const ALL = ["sequence", "reel", "topology", "tokens"];
const LABELS = { sequence: "Sequence", reel: "Movie reel", topology: "Topology", tokens: "Tokens", flow: "Flow" };
const BANNER = { PERMIT: ["ALLOWED", "allow"], DENY: ["REFUSED", "deny"], HOLD: ["WAITING FOR APPROVAL", "wait"] };
const bannerOf = (d) => BANNER[d.outcome] || [d.outcome ? String(d.outcome).slice(0, 40) : "RESULT", "none"];
const CAST = ["browser", "idp", "agent", "gateway", "authorize", "mcp"];
const STARTER = {
  sequence: "The sequence diagram draws here: one lane per actor, one arrow per hop of the run.",
  reel: "The movie reel fills here: one numbered frame per hop, click a frame for the actual call.",
  topology: "The delegation chain draws here: sign-in to consent to exchange to gateway to tool.",
  tokens: "The tokens of a run appear here raw and decoded: user, agent, delegated. Client secrets and passwords never reach this page.",
  flow: "The flow draws here, hop by hop, when the agent runs.",
};

// The final pinned column cannot replace only its detail. This lab-owned composition keeps
// its contract and pinned views/widgets while mounting exactly one specialized StepDetail.
export default function EvidenceColumn({
  hops = [], shown = [], selected = null, onSelect, onCloseDetail, decision, started, views = ALL,
  view, onView, defaultView = "sequence", viewContent = {}, JsonView, count, headerExtra, lead,
  replace, hint, working, onReplay, saveTurns, holds = "pause", starterCast = CAST, onSkip,
  noViewText, children, runKey = "", stale = false, active = true, graph, tokenKinds,
}) {
  const viewOpener = useRef(null);
  const detailOpener = useRef(null);
  const sayTimer = useRef(null);
  const fold = useAgentFold();
  const [full, setFull] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [own, setOwn] = useState(defaultView);
  const [said, setSaid] = useState("");
  const controlled = view !== undefined;
  const on = controlled ? view : own;
  const shownViews = views.filter((v) => ALL.includes(v) && (v !== "tokens" || JsonView || viewContent.tokens));
  const detail = on !== "flow" && shown.length > 0 && selected != null && shown.some((hop) => hop.n === selected);
  const fullOn = replace ? null : full === "detail" && !detail ? null : full === "view" && !on ? null : full;
  const detailsAvailable = detail && fullOn === "view";
  const detailsVisible = !fullOn || fullOn === "detail" || showDetail;
  const lastHeld = holds !== "terminal" && shown.at(-1)?.verdict === "held";
  const visibleDecision = stale ? null : decision;
  const [word, cls] = visibleDecision ? bannerOf(visibleDecision) : [];
  const complete = Boolean(started) && !working && !lastHeld && hops.length > 0 && shown.length >= hops.length;
  const actions = Boolean(started) && hops.length > 0;
  const selectedCall = selected == null ? [...shown].reverse().find((hop) => hop.kind === "tool-dispatched") : shown.find((hop) => hop.n === selected) || [...shown].reverse().find((hop) => hop.kind === "tool-dispatched");
  const choose = (v) => { if (!controlled) setOwn(v); onView?.(v); };
  const closeFull = () => { setShowDetail(false); setFull(null); };
  const answer = () => { closeFull(); fold.onAnswer?.(); };
  const replayNow = () => { onReplay(); setSaid("Replaying the run."); clearTimeout(sayTimer.current); sayTimer.current = setTimeout(() => setSaid(""), 1500); };
  useEffect(() => () => clearTimeout(sayTimer.current), []);
  useEffect(() => { if (!active || full && !fullOn) setFull(null); }, [active, full, fullOn]);
  useEffect(() => { const call = { hop: [...shown].reverse().find((hop) => hop.kind === "tool-dispatched"), hops }; fold.onCallChange?.(call); }, [fold.onCallChange, shown, hops]);
  const panel = <StepDetail hops={shown} selected={selected} onSelect={onSelect} onClose={onCloseDetail}
    onFullScreen={fullOn ? undefined : () => { setShowDetail(false); setFull("detail"); }} fullScreenRef={detailOpener}
    fullScreen={fullOn === "detail"} hot={on === "flow" ? ["decision", "outcome", "error"] : ["tool", "arguments", "status"]} />;
  const content = (v) => {
    if (viewContent[v]) return viewContent[v];
    if (!hops.length) return <p className="ev-muted ev-starter__line" data-testid={`${v}-starter`}>{STARTER[v]}</p>;
    if (v === "sequence") return <SequenceView hops={shown} castHops={hops} actorStrip={false} selected={selected} onSelect={onSelect} />;
    if (v === "reel") return <div className="reel-main" aria-label="Movie reel"><MovieReel hops={shown} selected={selected} onSelect={onSelect} /></div>;
    if (v === "topology") return <TopologyView hops={hops} shown={shown} selected={selected} onSelect={onSelect} graph={graph} JsonView={JsonView} runKey={runKey} />;
    return <TokensView shown={shown} selected={selected} onSelect={onSelect} tokenKinds={tokenKinds} JsonView={JsonView} />;
  };

  return (
    <section className="evcol lab-evidence" aria-label="Evidence" data-testid="evidence-column">
      <p className="sr-only" role="status" data-testid="verdict-announce">{active && complete && visibleDecision ? `${word}. ${visibleDecision.text || ""}` : ""}</p>
      <header className="evcol__head">
        <h2 className="evcol__title"><span className="step-num" aria-hidden="true">2</span>Evidence</h2>
        <span className="ev-muted" data-testid="evidence-count">{count !== undefined ? count : started ? `${shown.length} of ${hops.length} hops` : "nothing run yet"}</span>
        {working && <PingSpinner size={22} label="Drawing the run…" className="evcol__spinner" />}
        {headerExtra}
        {working && onSkip && <button type="button" className="evcol__act" onClick={onSkip} data-testid="skip-reveal">Show all steps</button>}
        {actions && onReplay && <button type="button" className="evcol__act" aria-disabled={complete ? undefined : "true"} aria-describedby={complete ? undefined : "evcol-act-why"} onClick={() => { if (complete) replayNow(); }} data-testid="replay-run">Replay</button>}
        {actions && <button type="button" className="evcol__act" aria-disabled={complete ? undefined : "true"} aria-describedby={complete ? undefined : "evcol-act-why"} onClick={() => { if (complete) saveRun({ turns: saveTurns || [], hops }); }} data-testid="save-run">Save run (JSON)</button>}
        {actions && <span id="evcol-act-why" className="sr-only">{complete ? "" : "Available when the run is complete."}</span>}
        <span className="sr-only" role="status" data-testid="replay-announce">{said}</span>
      </header>
      {replace || <>
        {stale && <div className="notice" data-tone="warn" role="status" data-testid="evidence-stale"><p className="notice__body">{stale === "empty" ? "The previous run is not being shown. Run the new prompt to see its evidence." : "The previous run does not match this use case. Run the use case to see its evidence."}</p></div>}
        {visibleDecision && <div className="verdict" data-verdict={cls} data-testid="verdict-banner">
          <svg className="verdict__mark" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="2" /><path d={cls === "allow" ? "m11 18 5 5 10-10" : cls === "deny" ? "m12 12 12 12m0-12L12 24" : cls === "wait" ? "M18 10v9l6 4" : "M12 18h12"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <strong className="verdict__word">{word}</strong><p className="verdict__why">{visibleDecision.text}</p>
        </div>}
        {!started && <section className="ev-starter card" aria-label="What you will see after the first run" data-testid="evidence-starter">
          <p className="kicker">What you will see after the first run</p>
          <ul className="ev-starter__cast">{starterCast.map((c) => {
            const id = typeof c === "string" ? c : c.id;
            const a = actorOf(id);
            return <li key={id} className="ev-starter__tile" style={{ "--lane": laneVar(id) }} data-testid={`starter-actor-${id}`}><span className="ev-ini" aria-hidden="true">{a.initials}</span><span>{(typeof c === "object" && c.label) || a.label}</span></li>;
          })}</ul>
        </section>}
        {lead}
        <FullScreen open={Boolean(fullOn)} returnFocusRef={fullOn === "detail" ? detailOpener : viewOpener} label={fullOn === "detail" ? `Step ${selected} details, full screen` : `${LABELS[on]} view, full screen`} waiting={lastHeld} onAnswer={answer} onClose={closeFull}>
          <div className="evtabs seg" role="group" aria-label="Evidence view" data-testid="evidence-tabs" hidden={fullOn === "detail"}>
            {shownViews.map((v) => <button key={v} type="button" aria-pressed={on === v ? "true" : "false"} aria-controls="evpanel" data-view={v} data-testid={`evtab-${v}`} onClick={() => choose(v)}>{LABELS[v]}</button>)}
          </div>
          <div id="evpanel" role="region" aria-label={on ? `${LABELS[on]} view` : "Evidence view"} className={`evcol__panel ${fullOn ? "evcol__panel--full" : ""}`} data-testid="evpanel" data-view={on || "none"}>
            {!on && <p className="ev-muted" data-testid="no-view">{noViewText || "No evidence view is embedded. Pick a tab above."}</p>}
            {on && (detailsAvailable || !fullOn) && <div className="evcol__tools"><span className="ev-spacer" />{detailsAvailable && <button type="button" aria-pressed={showDetail} onClick={() => setShowDetail((value) => !value)}>Details</button>}{!fullOn && <button ref={viewOpener} type="button" data-testid="evidence-fullscreen" aria-label="Full screen" onClick={() => { setShowDetail(false); setFull("view"); }}>Full screen</button>}</div>}
            {on && <div className={`evcol__view ${fullOn === "view" && detailsVisible ? "evcol__view--detail" : ""} ${fullOn === "detail" ? "evcol__view--detail-only" : ""}`}>
              <div className="evcol__canvas" hidden={fullOn === "detail"}>{content(on)}<CallLine hop={selectedCall} hops={hops} testId="evidence-call" className="evcol__call" /></div>
              {detail && (fullOn ? <div hidden={!detailsVisible}>{panel}</div> : panel)}
            </div>}
            {!on && detail && panel}
            {on && !detail && shown.length > 0 && hint && <p className="ev-muted">{hint}</p>}
            {on && on !== "reel" && on !== "sequence" && on !== "flow" && shown.length > 0 && <aside className="reel-vertical" aria-label="Movie reel, one row"><MovieReel hops={shown} selected={selected} onSelect={onSelect} /></aside>}
          </div>
        </FullScreen>
      </>}
      {children}
    </section>
  );
}
