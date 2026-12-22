import { describe, expect, it } from "vitest";

import { formatCareerPeriod, maxCareerYear } from "./career";

describe("formatCareerPeriod", () => {
  it.each([
    [{ startYear: 2023, endYear: 2026 }, "2023 – 2026"],
    [{ startYear: 2026, endYear: null }, "2026 – en cours"],
    [{ startYear: 2024, endYear: 2024 }, "2024"],
  ])("formate %j en « %s »", (entry, expected) => {
    expect(formatCareerPeriod(entry)).toBe(expected);
  });
});

describe("maxCareerYear", () => {
  it("accepte l'année suivante", () => {
    expect(maxCareerYear(new Date("2026-12-22T12:00:00Z"))).toBe(2027);
  });
});
