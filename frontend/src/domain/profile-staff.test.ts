import { describe, expect, it } from "vitest";

import {
  AGE_CATEGORY_OPTIONS,
  AVAILABILITY_SLOT_OPTIONS,
  completionLabel,
  formatFunctions,
  labelsOf,
  parseQualificationRows,
  STAFF_FUNCTION_OPTIONS,
  toQualificationRows,
} from "./profile-staff";

describe("listes", () => {
  it.each([
    { name: "fonctions", options: STAFF_FUNCTION_OPTIONS },
    { name: "catégories", options: AGE_CATEGORY_OPTIONS },
    { name: "créneaux", options: AVAILABILITY_SLOT_OPTIONS },
  ])("$name : valeurs et libellés distincts", ({ options }) => {
    expect(new Set(options.map((option) => option.value)).size).toBe(options.length);
    expect(new Set(options.map((option) => option.label)).size).toBe(options.length);
  });

  it("remet les libellés dans l'ordre de la liste", () => {
    expect(labelsOf(AGE_CATEGORY_OPTIONS, ["u15", "baby_hand", "u9"])).toEqual([
      "Baby hand",
      "U9",
      "U15",
    ]);
  });

  it("remplace « Autre » par le libellé saisi", () => {
    expect(formatFunctions(["autre", "arbitre"], "Délégué de match")).toEqual([
      "Arbitre",
      "Autre : Délégué de match",
    ]);
    expect(formatFunctions(["autre"], null)).toEqual(["Autre"]);
  });
});

describe("qualifications", () => {
  it("convertit les qualifications en lignes de formulaire", () => {
    expect(
      toQualificationRows([
        { title: "Diplôme", year: 2019 },
        { title: "Brevet", year: null },
      ]),
    ).toEqual([
      { title: "Diplôme", year: "2019" },
      { title: "Brevet", year: "" },
    ]);
  });

  it("ignore les lignes vides et nettoie les valeurs", () => {
    expect(
      parseQualificationRows(
        [
          { title: "  Diplôme  ", year: " 2019 " },
          { title: "", year: "" },
          { title: "Brevet", year: "" },
        ],
        2027,
      ),
    ).toEqual({
      qualifications: [
        { title: "Diplôme", year: 2019 },
        { title: "Brevet", year: null },
      ],
      error: null,
    });
  });

  it.each([
    ["un intitulé absent", { title: "", year: "2019" }, "Renseignez l'intitulé"],
    ["un intitulé trop long", { title: "x".repeat(101), year: "" }, "100 caractères"],
    ["une année non numérique", { title: "Brevet", year: "20x9" }, "comprise entre 1950 et 2027"],
    ["une année avant 1950", { title: "Brevet", year: "1949" }, "comprise entre 1950 et 2027"],
    ["une année future", { title: "Brevet", year: "2028" }, "comprise entre 1950 et 2027"],
  ])("refuse %s", (_name, row, message) => {
    expect(parseQualificationRows([row], 2027).error).toContain(message);
  });

  it("refuse plus de 10 qualifications", () => {
    const rows = Array.from({ length: 11 }, (_, index) => ({
      title: `Brevet ${String(index)}`,
      year: "",
    }));

    expect(parseQualificationRows(rows, 2027).error).toContain("10 qualifications");
  });
});

describe("completionLabel", () => {
  it("donne un libellé lisible, ou le code s'il est inconnu", () => {
    expect(completionLabel("about")).toBe("À propos");
    expect(completionLabel("nouveau_champ")).toBe("nouveau_champ");
  });
});
