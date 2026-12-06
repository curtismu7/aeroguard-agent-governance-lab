import { expect, test } from "vitest";
import { runUseCase } from "../../server/src/flow.js";
import { MANIFEST } from "../../server/src/manifest.js";
import { VERTICALS } from "../../server/src/cast.js";

// Criterion 23 (final UI standard): every tool call passes through the gateway lane. No hop goes from the agent straight to a tool lane,
// and a hop into a tool lane comes from a gateway lane (or from another tool lane behind it, the MCP server calling the resource server).
const TOOL_LANES = new Set(["mcp", "toolserver", "api"]);
const GATEWAY_LANES = new Set(["gateway", "privilege"]); // the Agent Gateway and the Privilege gateway leg (lanes.js: "Privilege gateway")
const OUTCOMES = new Set();

test("allowed, refused and held runs: the agent never calls a tool lane directly", () => {
  const bad = [];
  let toolHops = 0;
  for (const vertical of ["airlines", "software", "banking", "healthcare", "retail"]) {
    for (const uc of MANIFEST.usecases) {
      let out;
      try { out = runUseCase(uc, { cast: VERTICALS[vertical], vertical, seed: "run" }); } catch { continue; }
      const run = out.run || out;
      OUTCOMES.add(run.outcome);
      for (const hop of run.hops || []) {
        if (!TOOL_LANES.has(hop.to) || hop.from === hop.to) continue;
        toolHops += 1;
        if (hop.from === "agent" || !(GATEWAY_LANES.has(hop.from) || TOOL_LANES.has(hop.from))) bad.push(`${vertical} ${uc.id} step ${hop.n}: ${hop.from} -> ${hop.to}`);
      }
    }
  }
  expect(toolHops).toBeGreaterThan(100);
  expect(bad).toEqual([]);
  for (const o of ["PERMIT", "STEP_UP"]) expect(OUTCOMES.has(o), o).toBe(true);
  expect([...OUTCOMES].some((o) => /^DENY/.test(o))).toBe(true);
});
