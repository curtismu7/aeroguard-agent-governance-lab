# Final UI conversion: aeroguard-agent-governance-LAB (spec)

**Status:** owner-accepted; PR #94 authorized for normal merge after final-head CI (2026-12-05)   **Owner:** curtismu7   **Tier:** 2

## Goal

Convert this lab's shell to the final UI standard (`AI-DEMO-Standalone/docs/specs/2026-11-29-final-ui-standard.md`)
without changing its features, hops, sequence, story, evidence, refusals or Mock/Real behaviour. This is a
visual/shell conversion: re-vendor the shared packages, take the shared header (top-menu) and mode modal, drop
duplicate chrome, and repair lab-owned CSS only.

**Canonical shared snapshot (immutable, owner 2026-12-05):** `da1b968c1eb3b4824cc2a685fb261a6a5669a052`
(AI-DEMO-Standalone). Every vendored file comes from that commit, never from mutable shared `main`. Shared PRs
#865, #868, #874 and #887 are excluded. One diff is allowed against that snapshot: PR #913's merged TopMenu
`A−, smaller text` / `A+, larger text` accessible-label correction (commit `73f992b7`), verified byte for byte
against that PR's result.

## Lab-owned deviations accepted by the owner (2026-12-05, "Include both")

1. **`web/src/evidence/lanes.js` keeps its custom actors** `pingone`, `toolserver` and `hive`. They are a
   documented lab-owned deviation, NOT hand-drift. They are preserved verbatim, not folded into shared, and are
   disclosed in `docs/FINAL-UI-CONVERSION.md`.
2. **Only those three actor definitions stay.** The rest of `lanes.js`, the lane CSS and the other evidence files
   come from the canonical snapshot. `actorOf` remains the shared `actorOf(id)`; no second accepted deviation is
   inferred from the actor customization. App wiring or its tests must adapt to the shared API rather than editing
   vendored evidence components. The preserved actor blocks are verified by their semantic tests and the package
   checksum regenerated after re-vendoring.

## Owner decisions already on `main` that constrain this conversion (do not silently reverse)

- **2026-11-16 "the page never says how it runs"** vs **2026-11-29 / final-UI rule 2 (mode modal + Mock | Real)**:
  the newer decisions win, as they already do on `main` (the header toggle returned in #88). So: the shared
  `ModeModal` opens on first load; the mode control becomes the shared `mode` segmented control; the neutral banner
  becomes the neutral notice style; the hidden `data-testid="mode"` marker stays. The tests that pin "no mode
  control" / "no words" are updated to the newer rule and say so.
- The segment labels are the shared **Mock** and **Real**; Real keeps its server-driven availability (the 409 path
  and `realRefusal` reason are unchanged). The shared `data-testid="mode-mock"` stays; the old `mode-real-btn`
  selector moves to shared `mode-real`, and the obsolete hidden alias is removed. The hidden `data-testid="mode"`
  state marker remains. No shared component is edited to add test ids.

## Acceptance criteria (each a runnable check)

1. Every vendored file is byte-identical to its `shared@da1b968c` source (+ the #913 TopMenu label delta + the
   documented `lanes.js` / evidence-lane deviations). `cmp` loop pasted, all equal.
2. Every pin is regenerated with its own package command (`scripts/check-ui-standard.sh --pin`, `shasum` header of
   the pin file, `node scripts/story-checkPin.mjs --write`, the diagram-kit controls pin from its header) and every
   pin test passes. No pin or vendored file is hand-edited.
3. `bash scripts/check-ui-standard.sh` with `STANDALONE_UI_CANONICAL=<snapshot css>` passes;
   `check-css.sh`, `check-pins.sh` pass; `check-ui-patterns.mjs` has no more rule hits than the baseline
   (measured candidate: 9 pages, P1/P9/P10/T5/S1/J1/V1 advisory, 0 enforced); `check-shelf-link.mjs` prints OK.
4. Header: shared TopMenu with the lab's tabs in the nav slot, one row at >=900px and <=64px at 375px, one View
   menu (theme + text size), Present named Present, the phone menu sheet, the Shelf link still working
   (`GET /api/shelf` answers), no second theme/text-size control. No `mode-select` / `theme-select` / `font-select`
   / `font-stepper` ids remain anywhere (tests, e2e, video).
5. The shared `ModeModal` opens on first load and again on a mode change, closes on Got it and Escape, and its
   MOCK/REAL lines are honest about what is simulated in this lab (HIVE represented, never called; lab-invented
   data; Real reaches only the configured hosts).
6. Agent run: the vendored shared column/layout/evidence (Beat, CallLine/ToolCallLine, TurnSteps, fold + full
   screen) is wired so the existing behaviour is preserved: Sequence default, never Sequence and Movie reel at
    once, "n of N hops" while drawing, a served held run ends completely and answering its phone starts a new run,
   the verdict comes from the call's
   status, mock hops keep their mock tag in Real, plain-English hop titles, chat composer (criterion 21 is already
   satisfied by the lab's chat and is kept).
7. Story: current shared overlay/engine/vendor set including `checkPin.mjs` and `proof.js`; the walk from the default
   tab still reaches the final verdict in both themes. **Owner-approved spec correction (2026-12-05):** `fill.js`
   and `StoryPanel.jsx` were incorrectly listed as Story-mode files; they are older talk-track panel files and stay
   excluded. The frozen `story-checkPin.mjs` is unchanged. `runObservabilityReaders.js` remains optional because this
   lab reads no logs. No implementation change or vendored-file addition follows from this correction.
8. Gates: `npm test` (server + web + scripts) green except the documented pre-existing reds; `npm run build`
   passes; `npm run doctor` passes on a free in-range port; the content pack validates; `npm run e2e` passes on my
   own Mock server; `check-no-ai-attribution.sh`, gitleaks and `git diff --check` clean; `actionlint` clean on any
   edited workflow.
9. Browser: production build on my own isolated Mock server, 1600x950 and 375x812, light and dark, keyboard/focus,
   empty state and a long name; screenshots read by the agent. Compact-dialog/resize geometry checked.
10. Independent review of the exact committed head, P0-P3 findings fixed failing-first. The PR began as a draft;
    the owner accepted the visuals on 2026-12-05 and explicitly authorized marking #94 ready and normally merging
    only #94 after fresh final-head CI passes. History is not rewritten.

## Unhappy paths (each needs a check)

- No settings at all (fresh clone): Mock only, Real segment locked with the server's own reason, modal says MOCK.
- Real refused (409): the header still shows the mode the server actually runs; no label claims Real ran.
- A run refused by policy or a 4xx/5xx from the lab API: verdict never reads ALLOWED.
- Long agent/user names, 375px phone sheet, text size L: no control falls off the header, the sheet holds the nav.
- Storage blocked (private window): theme/text size/view fall back to defaults without errors.
- Reduced motion: no packet animation; the reveal still draws the same evidence.
- A vendored file edited by hand: the pin tests fail (regression coverage, added here).

## Out of scope

- Shared source, other labs, the meta repo, other open PRs. No Docker rebuild, no deployment, no submodule pin,
  no Real/tenant call. Normal merge of only PR #94 is the sole authorized exception, following owner acceptance
  and fresh final-head CI.
- Building missing shared components (Flow view is vendored with the package but stays OFF: Sequence default).
- The shared evidence `actorOf(id, hops)` hook: parked, listed below, never hand-built here.
- A take re-record (none happens); `video/take.py` is only updated for moved ids.
- The shared composer/beat-slot changes the lab does not use.
- Pre-existing reds that are not caused by this conversion (recorded below).

## Protected / must not break

Mock/Real switching and the 409 path; opening-mode derivation (`openingMode`); the golden four-packs byte-identity;
the hidden `data-testid="mode"` and `mode-real` markers; Story, Play for me, the take and the e2e; `JsonPane` rule
24; diagram box details, drag, zoom and Reset; per-workspace isolation and netguard; no new dependency in the app
(`playwright`/`axe-core` live in scratch only).

## Pre-existing reds on `main` (recorded, not fixed here)

- On this machine the unmodified serialized server gate needs fixed ports 7814–7816 and 7831, which OrbStack
  forwards currently occupy. A run is recorded only when those listeners are free; unrelated listeners are not
  stopped. `server/test/docker-live.test.js` "Docker with no .env" also probes fixed port 7821.
- `scripts/repo.test.mjs` "every JSON pane goes through the token-decoding wrapper" was an earlier recorded red;
  the candidate tree passes it and no longer lists it as a known failure.
- Parent `check-css.sh` still fails on the immutable `run-observability.css:86` italic rule. Parent
  `check-drift.sh` inherits that failure and compares the approved frozen stylesheet with mutable shared `main`;
  the immutable stylesheet check replaces only that stale comparison. Neither vendored file is edited.
- Lab CI on `main` is red only on the canonical-stylesheet job (V1 drift), which this conversion fixes; the open
  PR #92 relaxes that check for unconverted labs and conflicts with this branch intentionally (the conversion wins).

## Environment note

MacBook Air unreachable and local load high: Node 26 local fallback (v26.8.2), stated per owner instruction.

## Verification plan

Run each criterion's command fresh, paste counts and exit codes in the PR, then hand the committed head + full diff
to an independent reviewer. After the owner's 2026-12-05 visual acceptance and explicit merge instruction, verify
fresh all-green CI on the exact documentation-only final head, mark #94 ready, merge only #94 normally without
rewriting history, and report post-merge main CI. No other PR is merged.
