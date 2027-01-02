import { describe, expect, it } from "vitest";

import {
  formatBirthDate,
  formatMobility,
  formatPlace,
  genderLabel,
  isProfileGender,
  positionLabel,
  PROFILE_GENDER_OPTIONS,
} from "./profile";

describe("positionLabel", () => {
  it("renvoie le libellé d'un poste connu, le code sinon", () => {
    expect(positionLabel("demi_centre")).toBe("Demi-centre");
    expect(positionLabel("inconnu")).toBe("inconnu");
  });
});

describe("formatPlace", () => {
  it.each([
    ["Bordeaux", 12, "Bordeaux (12 km)"],
    ["Bordeaux", 0, "Bordeaux (moins d'1 km)"],
    ["Bordeaux", null, "Bordeaux"],
    [null, 12, "Non renseignée"],
  ])("%s, %s : %s", (city, distance, expected) => {
    expect(formatPlace(city, distance)).toBe(expected);
  });
});

describe("formatMobility", () => {
  it("formule la mobilité", () => {
    expect(formatMobility(25)).toBe("Jusqu'à 25 km");
    expect(formatMobility(0)).toBe("Pas de déplacement");
  });
});

describe("formatBirthDate", () => {
  it("écrit la date en français, sans décalage de fuseau", () => {
    expect(formatBirthDate("1998-03-12")).toBe("12 mars 1998");
    expect(formatBirthDate("2000-12-31")).toBe("31 décembre 2000");
  });
});

describe("genre", () => {
  it("reconnaît les trois valeurs et aucune autre", () => {
    expect(PROFILE_GENDER_OPTIONS.map((option) => option.value)).toEqual([
      "masculin",
      "feminin",
      "non_precise",
    ]);
    for (const value of ["masculin", "feminin", "non_precise"]) {
      expect(isProfileGender(value)).toBe(true);
    }
    for (const value of ["mixte", "autre", ""]) {
      expect(isProfileGender(value)).toBe(false);
    }
  });

  it("donne un libellé lisible à chaque valeur", () => {
    expect(genderLabel("masculin")).toBe("Masculin");
    expect(genderLabel("feminin")).toBe("Féminin");
    expect(genderLabel("non_precise")).toBe("Sans précision");
  });
});
