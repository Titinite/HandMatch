import { describe, expect, it } from "vitest";

import { formatFrenchMobile, normalizeFrenchMobile } from "./phone";

describe("normalizeFrenchMobile", () => {
  it.each([
    ["06 12 34 56 78", "+33612345678"],
    ["07.12.34.56.78", "+33712345678"],
    ["+33 6 12 34 56 78", "+33612345678"],
    ["0033612345678", "+33612345678"],
  ])("« %s » devient « %s »", (input, expected) => {
    expect(normalizeFrenchMobile(input)).toBe(expected);
  });

  it.each(["01 23 45 67 89", "06 12 34", "+44 7 12 34 56 78", "texte", ""])(
    "refuse « %s »",
    (input) => {
      expect(normalizeFrenchMobile(input)).toBeNull();
    },
  );
});

describe("formatFrenchMobile", () => {
  it("présente un mobile au format national", () => {
    expect(formatFrenchMobile("+33612345678")).toBe("06 12 34 56 78");
  });

  it("laisse une autre valeur telle quelle", () => {
    expect(formatFrenchMobile("")).toBe("");
    expect(formatFrenchMobile("0612345678")).toBe("0612345678");
  });
});
