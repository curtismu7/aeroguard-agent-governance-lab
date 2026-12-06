import { describe, expect, test } from "vitest";
import fs from "node:fs";
import path from "node:path";

// The Agent column is twice as tall as it was (owner, 2026-11-16) and its message box stays pinned to the window's bottom edge. jsdom has no layout, so this
// pins the rules themselves: the old cap was max-height: max(420px, calc(100vh - 196px)); twice that is height: max(840px, calc(200vh - 392px)).
const css = fs.readFileSync(path.join(process.cwd(), "src", "layout.css"), "utf8");
const wide = css.match(/@media \(min-width: 900px\) \{[^}]*\.agentcol \{[\s\S]*?\n\}/)?.[0] ?? "";

describe("the Agent column's height", () => {
  test("twice the old cap, no longer sticky to the top or capped by max-height", () => {
    expect(wide).toMatch(/\.agentcol \{ height: max\(840px, calc\(200vh - 392px\)\); \}/);
    expect(wide).not.toMatch(/\.agentcol \{[^}]*(position: sticky|max-height)/);
  });
  test("the transcript scrolls inside it and the message box is pinned to the bottom of the window", () => {
    expect(wide).toMatch(/\.agentcol__scroll \{ flex: 1 1 auto; overflow-y: auto; \}/);
    expect(wide).toMatch(/\.agentcol__compose \{ position: sticky; bottom: 0;/);
    expect(wide).not.toMatch(/\.agentcol__foot \{[^}]*sticky/); // the 190px of instructions and prompt chips must not cover the newest reply
  });
  test("below 900px the column is unchanged: it sizes to its content", () => {
    const base = css.match(/\.agentcol \{ flex: 1 1 clamp[^}]*\}/)?.[0] ?? "";
    expect(base).not.toMatch(/height/);
  });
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
    expect(css).toMatch(/\.shell-bar \.shell-brand \{ flex: 0 0 auto; \}/);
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
    // the visually hidden tagline is one line on purpose; every other brand rule may not clip or hold the name
    for (const rule of brandRules.filter((r) => !/^[^{]*\.shell-brand__tag \{/.test(r.trim()))) {
      expect(rule).not.toMatch(/text-overflow: ellipsis/);
      expect(rule).not.toMatch(/white-space: nowrap/);
    }
  });
  test("wide, the brand keeps its full width with the tagline under the name; up to 1280px the tagline is hidden, and with Sign in on the bar the brand keeps its 14rem box so the tabs fit", () => {
    expect(css).toMatch(/\.shell-bar \.shell-brand \{ flex: 0 0 auto; \}/);
    const narrow = css.match(/@media \(max-width: 1280px\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(narrow).toMatch(/\.shell-bar \.shell-brand \{ flex: 0 1 auto; \}/);
    expect(narrow).toMatch(/\.shell-bar:has\(\.top-menu__signin-slot\) \.shell-brand \{ flex: 0 1 14rem; \}/);
    expect(narrow).toMatch(/\.shell-bar \.shell-brand__tag \{ position: absolute;[^}]*clip: rect\(0 0 0 0\);/);
  });
  test("on a phone, Sign in puts the brand on its own row; without it the name takes the width the controls leave, and the decorative mark gives up its room", () => {
    const phone = css.match(/@media \(max-width: 600px\) \{\n  \/\* With Sign in[\s\S]*?\n\}/)?.[0] ?? "";
    expect(phone).toMatch(/\.shell-bar:has\(\.top-menu__signin-slot\) \{ flex-wrap: wrap; \}/);
    expect(phone).toMatch(/\.shell-bar:has\(\.top-menu__signin-slot\) > \.shell-brand \{ flex: 1 1 100%; max-width: 100%; \}/);
    expect(phone).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) > \.shell-brand \{ flex: 1 1 0; \}/);
    expect(phone).toMatch(/\.shell-bar:not\(:has\(\.top-menu__signin-slot\)\) > \.top-menu \{ flex: 0 0 auto; \}/);
    expect(phone).toMatch(/\.shell-bar \.shell-logo \{ display: none; \}/);
  });
  test("the static Sign in slot drops the shared centring shift, so it never slides over the brand", () => {
    expect(css).toMatch(/\.shell-bar \.top-menu__signin-slot \{ position: static; transform: none; \}/);
  });
});
