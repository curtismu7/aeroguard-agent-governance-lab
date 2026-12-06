import { describe, expect, test } from "vitest";
import { runUseCase } from "../../server/src/flow.js";
import { MANIFEST } from "../../server/src/manifest.js";
import { VERTICALS } from "../../server/src/cast.js";
import { plainRun } from "./plainTitles.js";

// Criterion 22 (final UI standard): every step title a viewer reads is plain English, never a protocol method, path or identifier. The
// engine's hop data stays as it is (the four-pack golden pins it byte for byte); the page shows plain titles through plainRun.
const looksLikeCode = (t) => /^(GET|POST|PUT|PATCH|DELETE)\b/.test(t) || /^[a-z]+\/[a-z]/i.test(t) || /\w\(/.test(t) || /[a-z]_[a-z]/.test(t);

describe("plain step titles (criterion 22)", () => {
  test("every hop of every use case in every full pack reads as plain words once the page has it", () => {
    const bad = new Set();
    let seen = 0;
    for (const vertical of ["airlines", "software", "banking", "healthcare", "retail"]) {
      for (const uc of MANIFEST.usecases) {
        let out;
        try { out = runUseCase(uc, { cast: VERTICALS[vertical], vertical, seed: "run" }); } catch { continue; }
        // The label is the step's sentence: the agent column's "Now" line reads it during a run, so it never opens with a method or a path
        // (a claim name in brackets, like "(may_act)", is the teaching and stays).
        for (const hop of plainRun(out.run || out).hops) { seen += 1; if (!hop.title || hop.title === hop.kind || looksLikeCode(hop.title)) bad.add(`${hop.kind}: ${hop.title}`); if (hop.label && (/^(GET|POST|PUT|PATCH|DELETE)\b/.test(hop.label) || /^[a-z]+\/[a-z]/i.test(hop.label))) bad.add(`${hop.kind} label: ${hop.label}`); }
      }
    }
    expect(seen).toBeGreaterThan(1000); // the engine really ran
    expect([...bad]).toEqual([]);
  });
  test("the protocol method is kept on the hop's request, and a run without hops passes through", () => {
    const hop = { n: 2, kind: "tools-list-challenge", title: "tools/list 401", request: { body: { method: "tools/list" } } };
    const out = plainRun({ hops: [hop] });
    expect(out.hops[0].title).not.toMatch(/tools\//);
    expect(out.hops[0].request.body.method).toBe("tools/list");
    expect(hop.title).toBe("tools/list 401"); // never mutates the server's data
    expect(plainRun(null)).toBe(null);
  });
});
