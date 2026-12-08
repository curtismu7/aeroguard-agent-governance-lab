import { describe, expect, test, vi } from "vitest";
import { consoleData, consolePromptGroups } from "./consoleData.js";
import { airlineRealBody, realBody, runBody } from "./testFixtures.js";
import { loadLabChat, saveLabChat } from "./resume.js";

const prompts = [
  { uc: "UC1", text: "show my trips", title: "Upcoming trips", route: "Here", expectedOutcome: "PERMIT" },
  { uc: "UC7", text: "book Denver in business", title: "Book a domestic flight", route: "Here", expectedOutcome: "STEP_UP" },
  { uc: "UC27", text: "open the third-party tool", title: "Third-party call", route: "Hand off", expectedOutcome: "DENY" },
];

describe("data for the shared Console, before ConsoleViews is published", () => {
  test("categorises catalog prompts without turning an outcome into access", () => {
    const groups = consolePromptGroups(prompts);
    expect(groups.map((g) => [g.id, g.label, g.items.map((p) => p.id)])).toEqual([
      ["prompts", "Try a prompt", ["UC1", "UC7"]],
      ["handoff", "Opens its own app", ["UC27"]],
    ]);
    expect(groups[0].items[1]).toMatchObject({ text: prompts[1].text, outcome: "STEP_UP" });
    expect(groups[0].items[1].allowed).toBeUndefined();
  });

  test("preserves a Mock run's hops, tokens and trace without manufacturing missing evidence", () => {
    const source = runBody("UC1", { gatewayTrace: [{ method: "tools/list", decision: "observed" }] }).run;
    const data = consoleData({ prompts, run: source });
    expect(data.hops).toBe(source.hops);
    expect(data.tokens).toBe(source.tokens);
    expect(data.gatewayTrace).toBe(source.gatewayTrace);
    expect(data.traceId).toBe(source.traceId);
    expect(data.traceparent).toBe(source.traceparent);
    expect(data.real).toBe(false);
    expect(consoleData({ prompts }).hops).toEqual([]);
    expect(consoleData({ prompts }).gatewayTrace).toEqual([]);
  });

  test("preserves Real hops, raw actor tokens and gateway trace; removing the Real branch cannot pass", () => {
    const banking = realBody().run;
    banking.gatewayTrace = [{ method: "tools/call", decision: "inferred" }];
    const data = consoleData({ prompts, run: banking });
    expect(data.real).toBe(true);
    expect(data.hops.every((h) => h.source === "real")).toBe(true);
    expect(data.tokens.filter((t) => t.expectAct).map((t) => [t.raw, t.claims.act.sub])).toEqual(banking.tokens.filter((t) => t.expectAct).map((t) => [t.raw, "agent-1"]));
    expect(data.gatewayTrace).toBe(banking.gatewayTrace);
    expect(data.outcome).toBe("REAL_PERMIT");
    expect(data.mockFallback).toBe(false);
  });

  test("keeps a stubbed-Real local-tool hold and narrowed answer distinct, with no Mock substitution", () => {
    const held = consoleData({ prompts, run: airlineRealBody("hold").run });
    const narrowed = consoleData({ prompts, run: airlineRealBody("constrained").run });
    expect(held).toMatchObject({ real: true, outcome: "REAL_HOLD", provider: "local", mockFallback: false });
    expect(held.hops.some((h) => h.source === "not-run")).toBe(true);
    expect(narrowed.outcome).toBe("REAL_CONSTRAINED");
    expect(narrowed.constrained).toMatchObject({ asked: "business", granted: "economy" });
  });

  test("reload is shown text only: adapter creation performs no callback or network request", () => {
    window.sessionStorage.clear();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const rebuild = vi.fn();
    saveLabChat("/console-data/", [{ id: 1, said: "book", vertical: "airlines", persona: "standard", status: "done", result: airlineRealBody("hold") }]);
    const restored = loadLabChat("/console-data/");
    const data = consoleData({ prompts, turns: restored, onRestore: rebuild });
    expect(data.turns).toHaveLength(1);
    expect(data.turns[0].restored).toBe(true);
    expect(rebuild).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    window.sessionStorage.clear();
  });
});
