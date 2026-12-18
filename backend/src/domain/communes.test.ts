import { describe, expect, it } from "vitest";

import { normalizeSearchText } from "./communes.js";

describe("normalizeSearchText", () => {
  it.each([
    ["Rouen", "rouen"],
    ["ÉLANCOURT", "elancourt"],
    ["Sotteville-lès-Rouen", "sotteville les rouen"],
    ["  Saint-Médard-en-Jalles ", "saint medard en jalles"],
    ["L'Haÿ-les-Roses", "l hay les roses"],
    ["Cœur", "coeur"],
    ["76000", "76000"],
    ["", ""],
  ])("« %s » devient « %s »", (input, expected) => {
    expect(normalizeSearchText(input)).toBe(expected);
  });

  it("donne le même résultat pour la saisie et pour le nom importé", () => {
    expect(normalizeSearchText("saint-medard")).toBe(normalizeSearchText("Saint-Médard"));
  });
});
