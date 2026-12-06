import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";

const sha = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const path = (...parts) => parts.join("/").replace("/src/../../", "/../");
const pins = (path) => readFileSync(path, "utf8").split("\n")
  .filter((line) => line.trim() && !line.startsWith("#"))
  .map((line) => line.trim().split(/\s+/));

const PACKAGES = [
  { dir: "src/agent-run", pin: "agent-run.sha256", logo: /\.png$/, docs: ["README.md"] },
  { dir: "src/evidence", pin: "evidence.sha256", docs: ["README.md"] },
  { dir: "src/mode-modal", pin: "mode-modal.sha256", docs: ["ModeModal.test.jsx", "README.md"] },
  { dir: "src/diagram-kit", pin: "diagram-kit.sha256", entries: /^(?!animation$|controls$)[^.]/ },
  { dir: "src/diagram-kit/animation", pin: "animation.sha256" },
  { dir: "src/diagram-kit/controls", pin: "controls.sha256" },
  { dir: "src/floating-dialog", pin: "floating-dialog.sha256" },
];

describe("every adopted shared package is pinned and intact", () => {
  for (const { dir, pin, logo, entries, docs = ["README.md"] } of PACKAGES) {
    test(`${dir}/${pin} matches the files, with nothing unpinned`, () => {
      const listed = pins(`${dir}/${pin}`);
      expect(listed.length).toBeGreaterThan(0);
      for (const [hash, file] of listed) {
        expect(hash, file).toMatch(/^[0-9a-f]{64}$/);
        expect(sha(logo && logo.test(file) ? "public/branding/ping-logo.png" : `${dir}/${file}`), file).toBe(hash);
      }
      const expected = new Set([...docs, pin, ...listed.map(([, file]) => file).filter((file) => !logo?.test(file))]);
      expect(existsSync(`${dir}/README.md`), `${dir}/README.md is copied with the package`).toBe(true);
      const actual = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => {
          const parent = entry.parentPath.slice(dir.length + 1);
          const entryName = `${parent ? `${parent}/` : ""}${entry.name}`;
          return { entryName, skip: logo?.test(entryName) || Boolean(entries && ["animation", "controls"].includes(parent.split("/")[0])) };
        })
        .filter(({ entryName, skip }) => !skip && !entryName.startsWith(".") && !(dir === "src/mode-modal" && entryName === "ROLLOUT.md"))
        .map(({ entryName }) => entryName);
      expect(actual.sort(), `${dir} has an extra or missing package file`).toEqual([...expected].sort());
    });
  }

  test("the new dependency is only the canonical package's exact Motion version", () => {
    const { dependencies } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(dependencies.motion).toBe("14.14.0");
    expect(dependencies["@xyflow/react"]).toMatch(/^\^12\.12/);
    expect(existsSync("../package-lock.json")).toBe(true);
  });

  test("the app's evidence column keeps the shared default views (all five, Flow included; criterion 26)", () => {
    expect(readFileSync("src/App.jsx", "utf8")).not.toMatch(/<EvidenceColumn[^>]*\sviews=\{/);
  });
});
