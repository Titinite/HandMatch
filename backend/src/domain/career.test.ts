import { describe, expect, it } from "vitest";

import { maxCareerYear } from "./career.js";

describe("maxCareerYear", () => {
  it.each([
    ["2026-12-22", 2027],
    ["2027-01-01", 2028],
    ["2026-01-01", 2027],
  ])("au %s, la dernière année acceptée est %i", (today, expected) => {
    expect(maxCareerYear(today)).toBe(expected);
  });
});
