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

describe("the shared header owns its own layout", () => {
  for (const file of ["layout.css", "app.css"]) {
    test(`${file} has no lab rules for the shared header, menu or consumer skin`, () => {
      const text = fs.readFileSync(path.join(process.cwd(), "src", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(text).not.toMatch(/\.(shell-bar|top-menu|ca)(?![\w-])/);
    });
  }
  test("the duplicate spinner was removed; the kit is the only spinner implementation", () => {
    expect(fs.existsSync(path.join(process.cwd(), "src", "components", "PingSpinner.jsx"))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), "src", "components", "ping-spinner.css"))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), "src", "components", "VerifyMark.jsx"))).toBe(false);
    expect(fs.readFileSync(path.join(process.cwd(), "src", "App.jsx"), "utf8")).not.toMatch(/VerifyMark/);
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
  test("the brand text stays in the shared ShellBar markup; the lab sheet cannot override it", () => {
    expect(css).not.toMatch(/text-overflow: ellipsis/);
    const source = fs.readFileSync(path.join(process.cwd(), "src", "App.jsx"), "utf8");
    expect(source).toMatch(/shellBar=\{shellBarProps\}/);
    expect(source).not.toMatch(/<header className="shell-bar"/);
  });
});
