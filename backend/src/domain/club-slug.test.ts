import { describe, expect, it } from "vitest";

import { buildClubSlug } from "./club-slug.js";

const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("buildClubSlug", () => {
  it.each([
    ["AS Handball Exemple", "as-handball-exemple"],
    ["Bègles Jeunesse Handball", "begles-jeunesse-handball"],
    ["  Club   de l'Étoile  ", "club-de-l-etoile"],
    ["HBC 33 - Section Loisirs", "hbc-33-section-loisirs"],
    ["!!!", "club"],
  ])("« %s » devient « %s »", (name, expected) => {
    expect(buildClubSlug(name, "Bordeaux")).toBe(expected);
  });

  it("ajoute la ville à la 2e tentative, puis un numéro", () => {
    expect(buildClubSlug("HBC Exemple", "Villenave-d'Ornon", 2)).toBe(
      "hbc-exemple-villenave-d-ornon",
    );
    expect(buildClubSlug("HBC Exemple", "Bordeaux", 3)).toBe("hbc-exemple-bordeaux-2");
    expect(buildClubSlug("HBC Exemple", "Bordeaux", 4)).toBe("hbc-exemple-bordeaux-3");
  });

  it.each(["Me", "register", "Levels"])("n'attribue jamais le segment réservé « %s »", (name) => {
    expect(buildClubSlug(name, "Bordeaux")).toMatch(/-club$/);
  });

  it("tronque un nom très long sans tiret final", () => {
    const slug = buildClubSlug(`${"a".repeat(39)} ${"b".repeat(20)}`, "Bordeaux");

    expect(slug).toBe("a".repeat(39));
  });

  it.each(["AS Handball Exemple", "Œuvre du Ballon", "李", "O'Neil", "---"])(
    "respecte toujours le format imposé par la base (%s)",
    (name) => {
      for (const attempt of [1, 2, 3, 4, 5]) {
        expect(buildClubSlug(name, "Saint-Médard-en-Jalles", attempt)).toMatch(SLUG_FORMAT);
      }
    },
  );
});
