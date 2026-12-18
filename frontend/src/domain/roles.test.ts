import { describe, expect, it } from "vitest";

import { PROFILE_ROLE_OPTIONS } from "./roles";

describe("PROFILE_ROLE_OPTIONS", () => {
  it("ne propose que les rôles à profil, ni club, ni parent, ni admin", () => {
    const values = PROFILE_ROLE_OPTIONS.map((option) => option.value);

    expect(values).toEqual(["joueur", "entraineur", "benevole"]);
  });
});
