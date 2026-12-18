import { describe, expect, it } from "vitest";

import { normalizeFrenchMobile } from "./phone.js";

describe("normalizeFrenchMobile", () => {
  it.each([
    ["06 12 34 56 78", "+33612345678"],
    ["0612345678", "+33612345678"],
    ["06.12.34.56.78", "+33612345678"],
    ["06-12-34-56-78", "+33612345678"],
    ["07 12 34 56 78", "+33712345678"],
    ["+33 6 12 34 56 78", "+33612345678"],
    ["+33712345678", "+33712345678"],
    ["0033 6 12 34 56 78", "+33612345678"],
  ])("« %s » devient « %s »", (input, expected) => {
    expect(normalizeFrenchMobile(input)).toBe(expected);
  });

  it.each([
    ["un fixe", "01 23 45 67 89"],
    ["un numéro trop court", "06 12 34 56"],
    ["un numéro trop long", "06 12 34 56 78 9"],
    ["un indicatif étranger", "+44 7 12 34 56 78"],
    ["du texte", "pas un numéro"],
    ["une chaîne vide", ""],
    ["un 0 après +33", "+33 06 12 34 56 78"],
  ])("refuse %s", (_label, input) => {
    expect(normalizeFrenchMobile(input)).toBeNull();
  });
});
