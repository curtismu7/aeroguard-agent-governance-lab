import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { fileURLToPath } from "node:url";
import path from "node:path";

// The agent-run folder is vendored byte for byte from curtismu7/AI-DEMO-Standalone shared/agent-run (never edited here).
// The pin's first line says how to re-vendor; the hashes are checked on every test run.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const pin = readFileSync(path.join(HERE, "agent-run", "agent-run.sha256"), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#"));

describe("agent-run vendored pin", () => {
  test("every pinned file matches the canonical hash", () => {
    for (const line of pin) {
      const [hash, name] = line.trim().split(/\s+/);
      const file = name.includes("branding/") ? path.join(HERE, "..", "public", "branding", name.split("/").pop()) : path.join(HERE, "agent-run", name);
      const actual = createHash("sha256").update(readFileSync(file)).digest("hex");
      expect(actual, `${name} differs from the canonical shared/agent-run (re-vendor, do not edit)`).toBe(hash);
    }
  });
});
