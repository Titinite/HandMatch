import { describe, expect, it } from "vitest";

import { getAge, getAgeStatus, isPlausibleBirthDate, todayInParis } from "./age";

const TODAY = "2026-12-17";
const bornYearsAgo = (age: number): string => `${2026 - age}-01-01`;

describe("getAge", () => {
  it.each([
    ["2010-06-15", "2026-06-14", 15],
    ["2010-06-15", "2026-06-15", 16],
    ["2008-02-29", "2026-02-28", 17],
    ["2008-02-29", "2026-03-01", 18],
  ])("né le %s, le %s : %s ans", (birth, today, expected) => {
    expect(getAge(birth, today)).toBe(expected);
  });
});

describe("getAgeStatus", () => {
  it.each([
    [14, true, true, true],
    [15, true, true, true],
    [16, true, false, true],
    [17, true, false, true],
    [18, false, false, false],
  ])(
    "%s ans : mineur = %s, consentement = %s, contact parent = %s",
    (age, minor, consent, contact) => {
      expect(getAgeStatus(bornYearsAgo(age), TODAY)).toEqual({
        age,
        isMinor: minor,
        requiresParentalConsent: consent,
        requiresParentContact: contact,
      });
    },
  );
});

describe("isPlausibleBirthDate", () => {
  it.each([
    ["2000-01-01", true],
    ["2026-12-17", false],
    ["2027-01-01", false],
    ["1925-12-17", false],
    ["2026-02-30", false],
  ])("« %s » : %s", (date, expected) => {
    expect(isPlausibleBirthDate(date, TODAY)).toBe(expected);
  });
});

describe("todayInParis", () => {
  it("passe au jour suivant dès minuit à Paris", () => {
    expect(todayInParis(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});
