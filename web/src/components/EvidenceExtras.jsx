import { AIRLINE } from "../brand/airlineBrand.js";
import { Fragment } from "react";
import { appsOf, handoffCarry, routeOf } from "../handoff";
import { HANDOFF_WHY } from "../chat";
import { visible } from "../safeText";

// The lab's own panels for the shared evidence column (agent-run/EvidenceColumn): the Why list (in its children, under the views) and the
// hand-off summary (its replace slot). The lab's own evidence column wrapper is gone (criterion 26: one shared column, never a second copy).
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
