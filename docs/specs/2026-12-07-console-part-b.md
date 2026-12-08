# Console part B preparation

**Status:** preparation; **BLOCKED: kit, ConsoleViews not published**

**Owner:** curtismu7
**Branch / PR:** `feat/consumer-agent` / draft #106, never merged by this work

## Goal

Remove the consumer landing/Story integration and its consumer-only vendored files, preserve unrelated lifecycle, recovery, approval and Real fixes, and expose a pure adapter for the shared Console's existing data. Do not render a Console until the coordinator names a committed shared `ConsoleViews`.

## Acceptance criteria

1. No consumer view, home/Story wiring, `site.js` content or consumer-only vendored implementation remains. Existing Details is the lab's only view.
2. Resume, reauthentication, approval continuation, generation-cleared Real runs and recovery-code stale-response fixes retain their regressions.
3. Console data preserves run hops, categorised prompts, raw-token records and gateway trace by reference/value; no run is inferred from stored chat text.
4. A restored conversation is shown text only: no sign-in POST or cross-mode request is made by restoration. The existing intentional Mock reconstruction is limited to a validated Mock origin and matching vertical/persona; Real-origin, interrupted, held, mismatched and unknown legacy context never rebuild, including Real → Mock → reload.
5. Mock and stubbed-Real server fixtures both feed the adapter. Each Real rendering test in `real.test.jsx` must fail when its Real branch is removed; removal must not delegate to Mock.
6. No lab-owned Console JSX/CSS, vendored-file edit, live tenant, credential, deploy, force-push or merge.

## Unhappy paths

- Missing run/trace: empty evidence and trace, not invented steps.
- Hand-off prompts: retain the existing “Opens its own app” category, without relabelling runnable cases as permissions.
- Interrupted or held restored turn: retain its interrupted text-only state; never auto-approve or rebuild.
- Real denial/no-decision/hold: preserve the server's outcome and hops; no Mock fallback.
- Kit absent or unnamed: stop before wiring and browser Console proof.

## Out of scope

Shared-kit implementation, submodule pin, new Console rendering, tenant verification, deployment and merge.

## Verification plan

Focused failure-first removal and adapter tests; full web/server/scripts tests; production build; no-tenant doctor; the complete six-instance E2E in an isolated Linux container with its own ports 7824–7829, no outbound network and loopback-only fakes. This is container-hosted full-E2E evidence, not a claim about free host ports. Independent review of the exact final diff. Record `BLOCKED: kit, ConsoleViews not published`; reconcile draft PR and both UI trackers without claiming Console conversion.

## Retained subsets and checker limits

- Ordinary guided `StoryRoot` stays. The seven consumer-only auto-Story targets are deliberately absent: `web/src/story/{autoHost,autoScript,autoStory.test,storyPhrases,useAutoStory}` and the two matching server files. `server/test/story.test.js` calls the byte-unchanged shared `story-checkPin.mjs` and accepts exactly those seven omissions; every retained file must still match its hash and no additional file is allowed. The stock command-line checker still rejects this subset, so it is not a full-pin pass.
- `web/src/agent-run/agent-run.sha256` covers only the 47 retained files. `scripts/agent-subset.test.mjs` checks the hashes and exact directory subset; it does not replace canonical re-vendoring comparison. **BLOCKED: kit, non-consumer AgentRun subset not published** because the canonical `AgentColumn` still imports `consumerView.js`.
- **BLOCKED: local six-instance E2E, no free fixed block in 7814–7829.** Other labs own required ports and are not stopped for this run. Browser checks must use separately orchestrated isolated Mock and loopback-fake instances instead. A container with the complete private six-instance range and outbound networking disabled is the full E2E; separately orchestrated subsets are not.
- Existing Docker/entry-point tests use fixed ports as well. Results from another lab answering such a port are reported as environment interference, not a failure (or pass) of this diff.
