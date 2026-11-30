# Agent-run tab for appfire-agent-governance-LAB

**Owner:** curtismu7   **Tier:** 2 (colleagues and the SE cluster use this lab; spec, tests, browser verification, independent review before merge)
**Status:** building (worktree `.wt-appfire-agentrun`, branch `feat/agent-run-tab`)
**Reads first:** `AI-DEMO-Standalone/docs/AGENT-RUN-ADOPTION-GUIDE.md` (the guide this spec follows), `shared/agent-run/README.md`, the worked example `cedar-in-privilege-LAB` PR #30 (lab #30) and `agent-ui-mocks` `TabMock.jsx`.

## What the lab has today

Appfire-agent-governance is cohort A (already vendors `evidence/`, `hopDetail.mjs`, TopMenu). Its page:

- Nav: Agent (first, default) | Run history | Diagram | Talk track (+ a "More" menu of extra pages a run opens).
- Agent area (the Agno layout, full page width, owner waiver from the appfire build): Setup rail/sidebar (vertical, persona, use cases, What to type), AgentColumn-equivalent (chat turns + composer) and EvidenceColumn-equivalent (DecisionCard, views Sequence/Movie reel/Topology/Tokens, step detail, RunPanel at the bottom). All LAB-LOCAL components in `web/src/components/`.
- Engine: `POST /api/run/:id` returns the whole run (or NDJSON hop stream with `stream:true`, owner 2026-11-28) whose hops are already demo-hop/1 with lab-specific enrichments (`provider`, `answeredBy`, `decidedBy`, `decision`, `booking`...).
- Modes: Mock (engine) and Real (PingOne + gateway/tool server), live streaming hops in both.
- Panels that must survive: RunPanel (inputs + raw result), GatewayTrace (rule 25), RunObs (rule 27), MockPhone (holds), SignInDialog, Quick Config, DemoGuide, Compare, Story, Presenter, SetupSidebar, history.

## What we build

**One additive tab is NOT what this lab needs** — the lab's whole Agent page IS the agent interface. This conversion therefore replaces the lab's two columns with the shared ones through the slots (the customer-agent pattern: shared must be a superset; nothing is dropped), keeping:

- the nav and every other tab unchanged; "Agent" stays first and default (it already is; label "Agent" keeps its tests, the guide's "Agent run" wording is the fleet label — this lab keeps "Agent" to avoid breaking e2e wording pins, noted for the owner);
- the Setup rail/sidebar and Quick Config around the columns (lab chrome, unchanged);
- every panel via EvidenceColumn `children` (RunPanel, GatewayTrace, RunObs) and the slots (`lead` for Go deeper/Why, `headerExtra` for Full page, `viewContent` for the lab's DiagramView/TokenView, `picker` for the What-to-type groups, `starter` for the lab's starter);
- the live hop reveal via `useRevealedHops` fed from the existing NDJSON stream (`postJsonStream` onHop) — the reveal the lab already got in #81, now paced by the shared hook (holds pause on MockPhone holds; animate only the fresh run);
- the reply derived from the run (`chat.js` replyOf, unchanged — the lab's own derivation);
- MockPhone, SignInDialog, Compare, Story, DemoGuide, history: untouched, driven by the same state as today.

## Unhappy paths

- A run that 401s (Real sign-in required): dialog flow unchanged, no turn left spinning.
- A hold (REAL_HOLD / HITL / STEP_UP): MockPhone opens as today; the shared reveal pauses on the `held` hop and resumes on the approval retry (same run key, hops updated) — the #81 flow, preserved.
- A refusal/NO DECISION: verdict banner shows the lab's own decisionOf words via `decision`; guided runs pass `decision={null}`.
- Reset: clears turns, live state and the lab state exactly as today (generation counter already in App).
- A run the visitor replays from history or a Compare preset: `animate: false` (show at once).
- The hosted build: same components, mock-only — no behaviour change.

## What we will NOT do

- No change to the engine, API shapes, hop data, or the no-mock-words rules; hops stay byte-identical (server untouched).
- No deletion of any panel, test id or tab; the lab's own CSS classes stay (this lab does NOT adopt `.agentcol` deletion — its layout IS the appfire layout and its tests pin it; the AR1 fleet check is a guide aspiration, noted to the owner).
- No Story-mode, talk-track or presenter changes.

## Tests

- Existing web suite (625 tests) stays green — it pins the lab's testids, which the slots keep.
- New: the shared `agent-run.test.jsx` runs in the lab; a wiring test (fresh run reveals hop by hop; a hold pauses; Reset clears; the four views render from the same hop data).
- Server: no changes, so no new server tests; the golden fourPacks test must stay byte-green.

## Definition of done

- [x] `agent-run/` vendored byte-for-byte + pin test; `evidence/` NOT re-vendored (this lab's lanes.js carries the lab's own hive/P1AZ/actorOf(hops) extensions — the guide's "lab differences stay out of vendored files" applies in reverse: this lab's evidence/ IS ahead of canonical, so agent-run's sibling imports keep working and the canonical diff is a separate upstream PR, not this one).
- [x] The two columns are the shared ones; every existing panel and test id still on the page.
- [x] Lab suite + build green; browser walk (idle → mid-run → hold → done → refused, both modes). — done 2026-11-29 (Real: idle, streamed run with live hops, REAL_PERMIT + REAL_NO_DECISION refusals, DENY with step detail, Reset, tokens tab, Quick Config)
- [x] No AI attribution; `curtismu7` only.
