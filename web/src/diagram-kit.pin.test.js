// The vendored diagram kit (src/diagram-kit) must stay byte for byte what diagram-kit.sha256 pins, and the pin names the
// canonical pin's own Re-pin line. To update: copy shared/diagram-kit (pin included) from AI-DEMO-Standalone main again.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "diagram-kit");

describe("vendored diagram-kit", () => {
  it("matches diagram-kit.sha256, the canonical pin", () => {
    const text = fs.readFileSync(path.join(dir, "diagram-kit.sha256"), "utf8");
    // The pin is the canonical shared/diagram-kit/diagram-kit.sha256, byte for byte (its first line says how to re-pin); the commit it
    // came from is named in the re-vendor commit and docs/FINAL-UI-CONVERSION.md.
    expect(text.split("\n")[0]).toMatch(/^# .*Re-pin: shasum -a 256 /);
    const pins = text.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
    expect(pins.map(([, f]) => f).sort()).toEqual(["DiagramKit.jsx", "DiagramKit.test.jsx", "diagram-kit.css", "diagramKit.js", "diagramKit.test.js"]);
    for (const [h, f] of pins) expect(createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex"), f).toBe(h);
    expect(fs.readdirSync(dir).filter((f) => !["animation", "controls"].includes(f)).sort()).toEqual(["DiagramKit.jsx", "DiagramKit.test.jsx", "README.md", "diagram-kit.css", "diagram-kit.sha256", "diagramKit.js", "diagramKit.test.js"]);
  });
});
