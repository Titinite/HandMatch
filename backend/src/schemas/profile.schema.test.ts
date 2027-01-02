import { describe, expect, it } from "vitest";

import { dateOfBirthSchema, registerProfileSchema, updateProfileSchema } from "./profile.schema.js";

describe("dateOfBirthSchema", () => {
  it.each(["2000-01-01", "1980-12-31"])("accepte %s", (date) => {
    expect(dateOfBirthSchema.safeParse(date).success).toBe(true);
  });

  it.each(["2999-01-01", "1800-01-01", "2000-02-30", "01/01/2000", ""])("refuse « %s »", (date) => {
    expect(dateOfBirthSchema.safeParse(date).success).toBe(false);
  });
});

describe("genre", () => {
  const registration = {
    firstName: "Karim",
    lastName: "Benali",
    dateOfBirth: "2000-05-14",
    role: "joueur",
    email: "karim@exemple.fr",
    password: "un-mot-de-passe-solide",
    acceptedCgu: true,
    acceptedPrivacy: true,
  };

  function messageFor(result: ReturnType<typeof registerProfileSchema.safeParse>) {
    return result.error?.issues.find((issue) => issue.path[0] === "gender")?.message;
  }

  it.each(["masculin", "feminin", "non_precise"])("accepte « %s » à l'inscription", (gender) => {
    expect(registerProfileSchema.safeParse({ ...registration, gender }).success).toBe(true);
  });

  it("exige le genre à l'inscription", () => {
    const result = registerProfileSchema.safeParse(registration);

    expect(result.success).toBe(false);
    expect(messageFor(result)).toBe("Genre requis");
  });

  it.each(["mixte", "autre", "", 1, null])("refuse le genre %j à l'inscription", (gender) => {
    const result = registerProfileSchema.safeParse({ ...registration, gender });

    expect(result.success).toBe(false);
    expect(messageFor(result)).toBe("Genre invalide");
  });

  it("accepte un genre valide à la modification, et refuse un autre", () => {
    expect(updateProfileSchema.safeParse({ gender: "feminin" }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ gender: "mixte" }).success).toBe(false);
  });
});
