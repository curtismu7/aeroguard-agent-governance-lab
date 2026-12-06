import { describe, expect, test } from "vitest";
import { AIRLINE } from "./brand/airlineBrand.js";
import { LAB_MARK, LAB_NAME, LAB_TAG, LAB_TITLE } from "./labTitle.js";

describe("the lab title and its logo mark", () => {
  test("the name, tagline and title read the airline's short name from the shared brand file", () => {
    expect(LAB_NAME).toBe(`${AIRLINE.shortName} Agent Governance`);
    expect(LAB_TAG).toBe("Demo Lab");
    expect(LAB_TITLE).toBe(`${LAB_NAME} ${LAB_TAG}`);
  });
  test("the mark reads PAG, the initials of PingAir Agent Governance, not the old brand's AG", () => {
    expect(LAB_MARK).toBe("PAG");
  });
});
