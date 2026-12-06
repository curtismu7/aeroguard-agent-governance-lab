import { describe, expect, test } from "vitest";
import { AIRLINE } from "./brand/airlineBrand.js";
import { LAB_MARK, LAB_NAME, LAB_TAG, LAB_TITLE } from "./labTitle.js";

describe("the lab title and its logo mark", () => {
  test("the name, tagline and title read the airline's short name from the shared brand file", () => {
    expect(LAB_NAME.startsWith(`${AIRLINE.shortName} `)).toBe(true);
    expect(LAB_TITLE).toBe(`${LAB_NAME} ${LAB_TAG}`);
  });
  test("the mark is the initials of the name, so it follows a rename instead of keeping an old brand's letters", () => {
    expect(LAB_MARK).toBe(LAB_NAME.split(/\s+/).map((w) => w[0].toUpperCase()).join(""));
    expect(LAB_MARK[0]).toBe(AIRLINE.shortName[0].toUpperCase());
    expect(LAB_MARK).not.toBe("AG");
  });
});
