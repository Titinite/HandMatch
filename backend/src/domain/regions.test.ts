import { describe, expect, it } from "vitest";

import { regionOfCommune } from "./regions.js";

describe("regionOfCommune", () => {
  it.each([
    ["33063", "Nouvelle-Aquitaine"],
    ["76540", "Normandie"],
    ["75056", "Île-de-France"],
    ["13055", "Provence-Alpes-Côte d'Azur"],
    ["2A004", "Corse"],
    ["2B033", "Corse"],
    ["97105", "Guadeloupe"],
    ["97411", "La Réunion"],
  ])("la commune %s est en %s", (insee, region) => {
    expect(regionOfCommune(insee)).toBe(region);
  });

  it("couvre les 96 départements métropolitains", () => {
    const departments = [
      ...Array.from({ length: 95 }, (_, index) => String(index + 1).padStart(2, "0")).filter(
        (code) => code !== "20",
      ),
      "2A",
      "2B",
    ];

    expect(departments).toHaveLength(96);
    for (const department of departments) {
      expect(regionOfCommune(`${department}001`), department).not.toBeNull();
    }
  });

  it.each(["98714", "99999", ""])("renvoie null pour %s", (insee) => {
    expect(regionOfCommune(insee)).toBeNull();
  });
});
