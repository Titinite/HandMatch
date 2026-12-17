import { describe, expect, it } from "vitest";

import { dateOfBirthSchema } from "./profile.schema.js";

describe("dateOfBirthSchema", () => {
  it.each(["2000-01-01", "1980-12-31"])("accepte %s", (date) => {
    expect(dateOfBirthSchema.safeParse(date).success).toBe(true);
  });

  it.each(["2999-01-01", "1800-01-01", "2000-02-30", "01/01/2000", ""])("refuse « %s »", (date) => {
    expect(dateOfBirthSchema.safeParse(date).success).toBe(false);
  });
});
