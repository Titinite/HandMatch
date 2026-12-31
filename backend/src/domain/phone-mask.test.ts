import { describe, expect, it } from "vitest";

import { maskFrenchMobile } from "./phone.js";

describe("maskFrenchMobile", () => {
  it.each([
    ["+33612345678", "06 •• •• •• 78"],
    ["+33712345642", "07 •• •• •• 42"],
  ])("masque %s", (phone, expected) => {
    expect(maskFrenchMobile(phone)).toBe(expected);
  });

  it("ne révèle ni le milieu ni le numéro complet", () => {
    const masked = maskFrenchMobile("+33612345678") ?? "";

    expect(masked).not.toContain("1234");
    expect(masked).not.toContain("612345678");
  });

  it.each(["0612345678", "+33512345678", "+3361234567", "06 12 34 56 78", ""])(
    "renvoie null pour %j, sans jamais renvoyer la saisie",
    (phone) => {
      expect(maskFrenchMobile(phone)).toBeNull();
    },
  );
});
