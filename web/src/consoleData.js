import { isHandoff } from "./handoff.js";

// Preparation only, not a Console implementation. The shared ConsoleViews will receive these
// existing server records once its committed kit is named. Do not reconstruct runs from turns:
// chat restoration is shown text only (criterion 29.9) and performs no request or callback.
export function consolePromptGroups(prompts, catalog) {
  const run = [];
  const handoff = [];
  for (const p of Array.isArray(prompts) ? prompts : []) {
    if (!p || typeof p.text !== "string" || typeof p.uc !== "string") continue;
    const uc = catalog?.tracks?.flatMap((t) => t.usecases || []).find((u) => u.id === p.uc);
    const item = { id: p.uc, text: p.text, title: p.title, outcome: p.expectedOutcome ?? null, route: p.route ?? null };
    (p.route === "Hand off" || (uc && isHandoff(uc)) ? handoff : run).push(item);
  }
  return [
    { id: "prompts", label: "Try a prompt", items: run },
    { id: "handoff", label: "Opens its own app", items: handoff },
  ].filter((g) => g.items.length);
}

export function consoleData({ prompts = [], catalog = null, run = null, turns = [] } = {}) {
  return {
    prompts: consolePromptGroups(prompts, catalog),
    turns: Array.isArray(turns) ? turns : [],
    run,
    hops: Array.isArray(run?.hops) ? run.hops : [],
    tokens: Array.isArray(run?.tokens) ? run.tokens : [],
    gatewayTrace: Array.isArray(run?.gatewayTrace) ? run.gatewayTrace : [],
    traceId: run?.traceId ?? null,
    traceparent: run?.traceparent ?? null,
    outcome: run?.outcome ?? null,
    provider: run?.provider ?? null,
    constrained: run?.constrained ?? null,
    real: run?.mode === "live" && run?.kind === "real",
    mockFallback: false,
  };
}
