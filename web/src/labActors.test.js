import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { actorOf, laneVar } from "./evidence/lanes";
import "./labActors.js";

// The owner-accepted lanes deviation (docs/FINAL-UI-CONVERSION.md): three actors of this lab only. They are registered from a lab file,
// so the vendored evidence/lanes.js stays byte for byte equal to shared/evidence (its pin line is the canonical hash).
describe("the lab's own actors", () => {
  test("PingOne, the tool server and HIVE have their names and lanes", () => {
    expect(actorOf("pingone")).toMatchObject({ label: "PingOne", initials: "P1", lane: "idp" });
    expect(actorOf("toolserver")).toMatchObject({ label: "Tool server", initials: "TS", lane: "mcp" });
    expect(actorOf("hive")).toMatchObject({ label: "HIVE (not called)", initials: "HV", lane: "neutral", represented: true });
    expect(laneVar("pingone")).toBe("var(--lane-idp)");
  });
  test("the shared actors are untouched and lanes.js is the canonical copy", () => {
    expect(actorOf("gateway").label).toBe("Gateway");
    const pin = readFileSync("src/evidence/evidence.sha256", "utf8").split("\n").find((l) => / lanes\.js$/.test(l.trim()));
    expect(createHash("sha256").update(readFileSync("src/evidence/lanes.js")).digest("hex")).toBe(pin.trim().split(/\s+/)[0]);
  });
});
