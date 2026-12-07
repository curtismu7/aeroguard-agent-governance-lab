import { describe, expect, test } from "vitest";
import fs from "node:fs";
import path from "node:path";

const css = fs.readFileSync(path.join(process.cwd(), "src", "layout.css"), "utf8");

// The agent and evidence columns are the shared kit's (criteria 24-26): its size, dock, sticky composer and resize live in agent-run.css. A lab rule
// on .agentcol, .evcol, .turn or .composer overrides the kit (agent-run README, "Every agent has these"), so neither lab sheet has one.
describe("the lab's sheets never restyle the shared columns", () => {
  for (const file of ["layout.css", "app.css"]) {
    test(file, () => {
      const text = fs.readFileSync(path.join(process.cwd(), "src", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      const selectors = [...text.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((sel) => !sel.startsWith("@"));
      expect(selectors.filter((sel) => /\.(agentcol|evcol|evtabs|turns?|composer)(?![\w-])|\.(agentcol|evcol|turn|composer)(__|--)/.test(sel))).toEqual([]);
    });
  }
});

describe("the shell bar under a signed-in, crowded header", () => {
  test("the sign-in block and the flex row cannot push their siblings or paint through each other", () => {
    expect(css).toMatch(/\.shell-bar \.top-menu__signin-slot \{[^}]*flex: 0 1 auto;[^}]*min-width: 0;/);
    expect(css).toMatch(/\.shell-bar > \.top-menu \{[^}]*min-width: 0;/);
    // The sign-in slot is a static sibling: it sizes itself, instead of reserving a second slot.
    expect(css).not.toMatch(/--signin-w/);
    expect(css).toMatch(/\.top-menu \.top-menu__row/);
    expect(css).toMatch(/\.top-menu__row > \.shell-nav \{[^}]*width: 0;/);
    expect(css).toMatch(/\.shell-nav__list \{[^}]*flex: 1 1 0;/);
    expect(css).toMatch(/\.shell-bar \.shell-brand \{ flex: 0 1 14rem; \}/);
    expect(css).toMatch(/@media \(min-width: 900px\) \{\s*\.shell-bar \{ container-type: inline-size; \}\s*@container shell \(max-width: 1280px\)/);
    expect(css).toMatch(/\.shell-nav \{[^}]*contain: paint;/);
    expect(css).toMatch(/\.shell-nav__list \{[^}]*overflow-x: auto;/);
    expect(css).toMatch(/\.shell-more select \{ width: auto;/);
  });
});

describe("the risk strip: four rungs everywhere, five on the airline pack", () => {
  test("the grid reads its column count from --risk-n and defaults to four, so a four-pack strip is exactly as it was", () => {
    expect(css).toMatch(/\.risk \{ display: grid; grid-template-columns: repeat\(var\(--risk-n, 4\), minmax\(0, 1fr\)\);/);
  });
  test("the blue info tone lights the lit rung (CONSTRAINED is never red) with a token, not a colour literal", () => {
    expect(css).toMatch(/\.decision\[data-tone="info"\] \.risk__rung\[aria-current="step"\] \{ border-color: var\(--status-info\); \}/);
    expect(css.match(/\.decision\[data-tone="info"\][^}]*\}/)?.[0] ?? "").not.toMatch(/#[0-9a-f]{3,6}|rgb\(|danger/i);
  });
  test("on a phone five rungs read 2 + 2 + 1: the last, odd rung spans both columns", () => {
    expect(css).toMatch(/\.risk__rung:last-child:nth-child\(odd\) \{ grid-column: 1 \/ -1; \}/);
  });
});

describe("the header title is never cut off", () => {
  test("no rule clips the brand name with an ellipsis or keeps it on one line", () => {
    const brandRules = css.match(/[^{}]*\.shell-(name|brand)[^{}]*\{[^}]*\}/g) ?? [];
    expect(brandRules.length).toBeGreaterThan(0);
    // a visually hidden tagline or name (clip: rect(0 0 0 0)) is one line on purpose and is still read; no other brand rule may clip or hold the name
    for (const rule of brandRules.filter((r) => !/^\.shell-bar \.shell-brand__(tag|name) \{ position: absolute;[^}]*clip: rect\(0 0 0 0\);/.test(r.trim()))) {
      expect(rule).not.toMatch(/text-overflow: ellipsis/);
      expect(rule).not.toMatch(/white-space: nowrap/);
    }
  });
  test("the brand keeps the old 14rem box with the tagline hidden; only in Mock, with a bar about 1536px wide (container query), does it take its full width with the tagline shown", () => {
    expect(css).toMatch(/^\.shell-bar \.shell-brand \{ flex: 0 1 14rem; \}/m);
    expect(css).toMatch(/^\.shell-bar \.shell-brand__tag \{ position: absolute;[^}]*clip: rect\(0 0 0 0\);/m);
    expect(css).toMatch(/\.shell-bar \{[^}]*padding: 7px 16px;/);
    const wide = css.match(/@container shell \(min-width: 1504px\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(wide).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) \.shell-brand \{ flex: 0 0 auto; \}/);
    expect(wide).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) \.shell-brand__tag \{ position: static;/);
  });
  test("on a phone the bar stays one row: with Sign in on it the PAG mark stands in for the name (still read); Mock shows the name beside the controls, without the mark", () => {
    const phone = css.match(/@media \(max-width: 600px\) \{\n  \/\* One row, at most 64px[\s\S]*?\n\}/)?.[0] ?? "";
    expect(css).not.toMatch(/\.shell-bar:has\(\.top-menu__signin-slot\)/);
    expect(phone).toMatch(/\.shell-bar \.shell-brand__name \{ position: absolute;[^}]*clip: rect\(0 0 0 0\);/);
    expect(phone).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) > \.shell-brand \{ flex: 1 1 0; \}/);
    expect(phone).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) > \.top-menu \{ flex: 0 0 auto; \}/);
    expect(phone).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) \.shell-logo \{ display: none; \}/);
    expect(phone).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) \.shell-brand__name \{ position: static;[^}]*clip: auto;/);
    // the name is hidden nowhere else
    expect(css.replace(phone, "")).not.toMatch(/\.shell-brand__name \{ position: absolute/);
  });
  test("Signed in as and Sign out stay on one row inside the bar: Sign out never wraps below it (owner 2026-12-07: it floated over the Workspace chip)", () => {
    const slot = [...css.matchAll(/\.shell-bar \.top-menu__signin-slot \{([^}]*)\}/g)].map((m) => m[1]).join(";");
    expect(slot).not.toMatch(/flex-wrap: wrap/);
    expect(slot).toMatch(/max-width: 12rem;/); // the tabs keep their room (CI e2e: an uncapped slot squeezed the tab strip to 9 px)
    expect(slot).toMatch(/display: inline-grid; grid-template-columns: minmax\(0, auto\) auto;/);
    expect(css).toMatch(/\.shell-bar \.top-menu__signin-slot button \{ grid-column: 2; grid-row: 1 \/ span 2; white-space: nowrap; \}/);
  });

  test("the static Sign in slot drops the shared centring shift, so it never slides over the brand", () => {
    expect(css).toMatch(/\.shell-bar \.top-menu__signin-slot \{ position: static; transform: none; \}/);
  });
});
