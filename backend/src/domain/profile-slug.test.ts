import { describe, expect, it } from "vitest";

import { buildProfileSlug } from "./profile-slug.js";

const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("buildProfileSlug", () => {
  it.each([
    ["Karim", "karim-abcdef"],
    ["Jean-Pierre", "jean-pierre-abcdef"],
    ["Éloïse", "eloise-abcdef"],
    ["  Anne  Marie ", "anne-marie-abcdef"],
    ["L'Haÿ", "l-hay-abcdef"],
    ["李", "profil-abcdef"],
  ])("« %s » devient « %s »", (firstName, expected) => {
    expect(buildProfileSlug(firstName, "abcdef")).toBe(expected);
  });

  it("tronque un prénom très long sans laisser de tiret final", () => {
    const slug = buildProfileSlug(`${"a".repeat(29)}-${"b".repeat(20)}`, "abcdef");

    expect(slug).toBe(`${"a".repeat(29)}-abcdef`);
    expect(slug).toMatch(SLUG_FORMAT);
  });

  it("ajoute un suffixe aléatoire de 6 caractères hexadécimaux", () => {
    const first = buildProfileSlug("Karim");
    const second = buildProfileSlug("Karim");

    expect(first).toMatch(/^karim-[0-9a-f]{6}$/);
    expect(first).not.toBe(second);
  });

  it.each(["Karim", "Jean-Pierre", "O'Neil", "Éloïse", "李", "!!!"])(
    "respecte toujours le format imposé par la base (%s)",
    (firstName) => {
      expect(buildProfileSlug(firstName)).toMatch(SLUG_FORMAT);
    },
  );
});
