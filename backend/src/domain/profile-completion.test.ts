import { describe, expect, it } from "vitest";

import { computeCompletion } from "./profile-completion.js";

const EMPTY = {
  role: "joueur" as const,
  phone: null,
  communeId: null,
  about: null,
  soughtLevels: [],
  positions: [],
  functions: [],
  ageCategories: [],
  availabilitySlots: [],
  qualifications: [],
};

const FULL_COMMON = {
  phone: "+33639980001",
  communeId: "c1",
  about: "Présentation",
  soughtLevels: ["regionale_1"],
};

describe("computeCompletion", () => {
  it("ne compte rien pour un joueur sans information", () => {
    expect(computeCompletion(EMPTY)).toEqual({
      percent: 0,
      missing: ["phone", "commune", "about", "soughtLevels", "positions"],
    });
  });

  it("arrondit le pourcentage", () => {
    const result = computeCompletion({ ...EMPTY, phone: "+33639980001" });

    expect(result.percent).toBe(20);
    expect(result.missing).not.toContain("phone");
  });

  it("donne 100 % à un joueur complet, sans tenir compte des champs d'encadrement", () => {
    expect(computeCompletion({ ...EMPTY, ...FULL_COMMON, positions: ["gardien"] })).toEqual({
      percent: 100,
      missing: [],
    });
  });

  it("attend les champs d'encadrement d'un entraîneur, pas les postes", () => {
    const result = computeCompletion({ ...EMPTY, ...FULL_COMMON, role: "entraineur" });

    expect(result).toEqual({
      percent: 50,
      missing: ["functions", "ageCategories", "availabilitySlots", "qualifications"],
    });
  });

  it("ne demande pas de qualifications à un bénévole", () => {
    const result = computeCompletion({
      ...EMPTY,
      ...FULL_COMMON,
      role: "benevole",
      functions: ["table_de_marque"],
      ageCategories: ["u13"],
      availabilitySlots: ["weekend"],
    });

    expect(result).toEqual({ percent: 100, missing: [] });
  });

  it("ignore une présentation faite d'espaces", () => {
    expect(computeCompletion({ ...EMPTY, about: "   " }).missing).toContain("about");
  });
});
