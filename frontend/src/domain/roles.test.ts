import { describe, expect, it } from "vitest";

import { REGISTRATION_ROLE_OPTIONS } from "./roles";

describe("REGISTRATION_ROLE_OPTIONS", () => {
  it("ne propose pas le rôle club, qui a son propre parcours d'inscription", () => {
    const values = REGISTRATION_ROLE_OPTIONS.map((option) => option.value);

    expect(values).not.toContain("club");
    expect(values).not.toContain("admin");
    expect(values).toEqual(["joueur", "entraineur", "benevole", "parent"]);
  });
});
