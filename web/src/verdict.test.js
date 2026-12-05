import { describe, expect, test } from "vitest";
import { verdictState, verdictWord } from "./evidence/lanes";

describe("verdict words", () => {
  test("a hop that failed is named failed; the run's own no-decision card remains distinct", () => {
    expect(verdictWord("error")).toBe("failed");
    expect(verdictState("error")).toBe("bad");
    expect(verdictWord("deny")).toBe("denied");
    expect(verdictState("deny")).toBe("bad");
  });
});
