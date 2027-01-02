import { describe, expect, it } from "vitest";

import {
  AGE_CATEGORY_CODES,
  AVAILABILITY_SLOT_CODES,
  OTHER_FUNCTION,
  STAFF_FUNCTION_CODES,
} from "./profile-staff.js";

describe("listes des champs entraîneurs et bénévoles", () => {
  it.each([
    { name: "fonctions", codes: STAFF_FUNCTION_CODES },
    { name: "catégories d'âge", codes: AGE_CATEGORY_CODES },
    { name: "créneaux", codes: AVAILABILITY_SLOT_CODES },
  ])("$name : des codes distincts, en minuscules", ({ codes }) => {
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) {
      expect(code).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it("prévoit « autre » parmi les fonctions", () => {
    expect(STAFF_FUNCTION_CODES).toContain(OTHER_FUNCTION);
  });
});
