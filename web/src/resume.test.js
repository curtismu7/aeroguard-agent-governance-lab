import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { loadLabChat, saveLabChat } from "./resume.js";
import { saveChat } from "./agent-run/chatResume.js";

const LAB = "/review-resume/";

beforeEach(() => { window.sessionStorage.clear(); });
afterEach(() => { window.sessionStorage.clear(); });

describe("lab-owned resume context", () => {
  test("keeps restored reply text on a second save cycle and restores refusal presentation", () => {
    const live = [{ id: 7, said: "book", vertical: "airlines", persona: "standard", status: "done", result: { ok: true, body: { run: { kind: "real", reply: { text: "Booked." } } } } }];
    saveLabChat(LAB, live);
    saveLabChat(LAB, loadLabChat(LAB));
    expect(loadLabChat(LAB)[0].text).toBe("Booked.");
    saveLabChat(LAB, loadLabChat(LAB));
    expect(loadLabChat(LAB)[0].text).toBe("Booked.");
    saveChat(LAB, [{ id: 8, said: "no", status: "refused" }]);
    expect(loadLabChat(LAB)[0].refused).toBe(true);
  });

  test("keeps the last turn's own vertical and persona after the shared 32 KB trim", () => {
    const turn = (id, vertical, text) => ({ id, said: `question ${id}`, vertical, persona: "premium", status: "done", text });
    saveLabChat(LAB, Array.from({ length: 29 }, (_, i) => turn(i, i === 28 ? "software" : "banking", i === 28 ? "the latest reply" : "x".repeat(1160))));
    const restored = loadLabChat(LAB);
    expect(restored.length).toBeLessThan(29);
    expect(restored.at(-1).text).toBe("the latest reply");
    expect(restored.at(-1).vertical).toBe("software");
    expect(restored.at(-1).persona).toBe("premium");
  });

  test("identical repeated turns retain each turn's vertical and persona", () => {
    const repeated = (vertical, persona) => ({ id: vertical, said: "show my balance", ucId: "UC1", vertical, persona, status: "done", text: "Same balance." });
    saveLabChat(LAB, [ { ...repeated("airlines", "standard"), originMode: "live" }, { ...repeated("software", "premium"), originMode: "mock" } ]);
    expect(loadLabChat(LAB).map((t) => ({ vertical: t.vertical, persona: t.persona, originMode: t.originMode }))).toEqual([
      { vertical: "airlines", persona: "standard", originMode: "live" }, { vertical: "software", persona: "premium", originMode: "mock" },
    ]);
  });

  test("repeated restored turns retain each occurrence's context through later saves", () => {
    const repeated = (vertical, persona, id = vertical) => ({ id, said: "show my balance", ucId: "UC1", vertical, persona, status: "done", text: "Same balance." });
    saveLabChat(LAB, [repeated("airlines", "standard"), repeated("software", "premium"), repeated("banking", "standard")]);
    saveLabChat(LAB, [...loadLabChat(LAB), repeated("healthcare", "premium", "new")]);
    expect(loadLabChat(LAB).map((t) => ({ vertical: t.vertical, persona: t.persona }))).toEqual([
      { vertical: "airlines", persona: "standard" }, { vertical: "software", persona: "premium" },
      { vertical: "banking", persona: "standard" }, { vertical: "healthcare", persona: "premium" },
    ]);
  });

  test("persists validated origin, vertical and persona, not runs, tokens or untrusted values", () => {
    saveLabChat(LAB, [{ id: 7, said: "show", vertical: "banking", persona: "premium", status: "done", result: { ok: true, body: { run: { mode: "live", reply: { text: "original text" }, accessToken: "must-not-store" } } } }]);
    const restored = loadLabChat(LAB)[0];
    expect(restored.vertical).toBe("banking");
    expect(restored.persona).toBe("premium");
    expect(restored.originMode).toBe("live");
    expect(window.sessionStorage.getItem("aag.chat.context.v2")).not.toContain("must-not-store");
    window.sessionStorage.setItem("aag.chat.context.v2", JSON.stringify([{ id: "1-a", vertical: "not-a-vertical", persona: "root", originMode: "root" }]));
    expect(loadLabChat(LAB)[0].vertical).toBeUndefined();
    expect(loadLabChat(LAB)[0].originMode).toBeUndefined();
  });
});
