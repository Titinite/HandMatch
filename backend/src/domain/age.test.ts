import { describe, expect, it } from "vitest";

import { getAge, getAgeStatus, isPlausibleBirthDate, todayInParis } from "./age.js";

const TODAY = "2026-12-17";
/** Date de naissance donnant exactement `age` ans le jour de TODAY. */
const bornYearsAgo = (age: number): string => `${2026 - age}-01-01`;

describe("getAge", () => {
  it.each([
    ["2010-06-15", "2026-06-14", 15],
    ["2010-06-15", "2026-06-15", 16],
    ["2010-06-15", "2026-06-16", 16],
    ["2010-06-15", "2026-01-01", 15],
    ["2010-06-15", "2026-12-31", 16],
  ])("né le %s, le %s : %s ans", (birth, today, expected) => {
    expect(getAge(birth, today)).toBe(expected);
  });

  it("fête le 29 février le 1er mars les années non bissextiles", () => {
    expect(getAge("2008-02-29", "2026-02-28")).toBe(17);
    expect(getAge("2008-02-29", "2026-03-01")).toBe(18);
    expect(getAge("2008-02-29", "2024-02-29")).toBe(16);
  });

  it("refuse un format de date invalide", () => {
    expect(() => getAge("15/06/2010", TODAY)).toThrow(RangeError);
  });
});

describe("statuts légaux selon l'âge", () => {
  it.each([
    [14, true, true, true],
    [15, true, true, true],
    [16, true, false, true],
    [17, true, false, true],
    [18, false, false, false],
    [30, false, false, false],
  ])(
    "%s ans : mineur = %s, consentement parental = %s, contact parent = %s",
    (age, minor, consent, parentContact) => {
      expect(getAgeStatus(bornYearsAgo(age), TODAY)).toEqual({
        age,
        isMinor: minor,
        requiresParentalConsent: consent,
        requiresParentContact: parentContact,
      });
    },
  );

  it("passe de mineur à majeur le jour des 18 ans, sans intervention", () => {
    const birth = "2008-12-18";

    expect(getAgeStatus(birth, "2026-12-17").isMinor).toBe(true);
    expect(getAgeStatus(birth, "2026-12-18").isMinor).toBe(false);
  });
});

describe("isPlausibleBirthDate", () => {
  it.each([
    ["2000-01-01", true],
    ["2026-12-16", true],
    ["1925-12-18", true],
    ["2026-12-17", false],
    ["2027-01-01", false],
    ["1925-12-17", false],
    ["2026-02-30", false],
    ["n'importe quoi", false],
  ])("« %s » : %s", (date, expected) => {
    expect(isPlausibleBirthDate(date, TODAY)).toBe(expected);
  });
});

describe("todayInParis", () => {
  it("passe au jour suivant dès minuit à Paris (hiver, UTC+1)", () => {
    expect(todayInParis(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });

  it("passe au jour suivant dès minuit à Paris (été, UTC+2)", () => {
    expect(todayInParis(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
  });

  it("reste sur le même jour en milieu de journée", () => {
    expect(todayInParis(new Date("2026-12-17T12:00:00Z"))).toBe("2026-12-17");
  });
});
