# Retained `agent-run` subset

This lab adopts the **shared Agent + Evidence components**, not the consumer landing/Story system and not a local Console implementation. The byte-pinned implementations come from `curtismu7/AI-DEMO-Standalone` `shared/agent-run/`.

## Integrity and scope

- `agent-run.sha256` lists every retained implementation, stylesheet and byte-pinned test. `scripts/agent-subset.test.mjs` verifies every listed hash and rejects missing listed or additional implementation files. Direct canonical-source comparison is a separate re-vendoring check; this manifest does not claim full-kit provenance.
- Omitted consumer-only items are deliberate: `ConsumerStarter.jsx`, `ConsumerViews.jsx`, `SiteHome.jsx`, `ViewSwitch.jsx`, `consumer.css`, `consumer.test.jsx`, `consumerStory.test.jsx`, `useChatResume.js`, and `useStartView.js`.
- `consumerView.js` is retained unchanged solely because canonical `AgentColumn.jsx` imports its context even for ordinary Details. It is not evidence of consumer wiring. **BLOCKED: kit, non-consumer AgentRun subset not published.**
- Do not restore a consumer view by hand, create local Console JSX/CSS, or edit a retained implementation in this lab. Coordinate a shared-kit change and re-vendor instead.
- This README and the scoped hash manifest are lab-local documentation, not proof that the full upstream `agent-run` folder is unchanged.

The lab's own `useLabChatResume.js` composes the retained `chatResume.js` with its validated, bounded context store. It restores shown text only and owns clearing of both stores; it does not reconstruct Real runs or manufacture evidence.

## Console preparation

`web/src/consoleData.js` is a pure, non-rendering adapter over existing server runs and prompts. No `ConsoleViews` is wired here. Publication stability for the shared component awaits an explicit coordinator decision. See `docs/specs/2026-12-07-console-part-b.md` for the acceptance criteria, unhappy paths and verification status.
