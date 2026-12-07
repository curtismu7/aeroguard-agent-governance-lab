import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { takeReturn } from "./return";

beforeEach(() => { window.history.replaceState(null, "", "/"); });
afterEach(() => { window.history.replaceState(null, "", "/"); });

describe("takeReturn", () => {
  test("a known app and an id: returned, and the two params leave the address bar (path, other params and hash kept)", () => {
    window.history.replaceState(null, "", "/pingair-agent-governance/?returned=a2a-lab&uc=UC47&x=1#reel");
    expect(takeReturn()).toEqual({ app: "a2a-lab", uc: "UC47" });
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/pingair-agent-governance/?x=1#reel");
  });

  test("unknown app, bad ids or repeats: null, and the query is still cleaned", () => {
    for (const q of ["?returned=evil-app&uc=UC1", "?returned=a2a-lab&uc=%3Cimg%3E", "?returned=a2a-lab&uc=UC1&uc=UC2", "?returned=toString&uc=UC1", "?uc=UC1"]) {
      window.history.replaceState(null, "", `/${q}`);
      expect(takeReturn(), q).toBeNull();
      expect(window.location.search, q).toBe("");
    }
    window.history.replaceState(null, "", "/?other=1");
    expect(takeReturn()).toBeNull();
    expect(window.location.search).toBe("?other=1");
  });
});
