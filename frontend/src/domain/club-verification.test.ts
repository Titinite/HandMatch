import { describe, expect, it } from "vitest";

import { availableDecisions, formatAge } from "./club-verification";

describe("availableDecisions", () => {
  it("permet de valider ou refuser une demande en attente", () => {
    expect(availableDecisions("en_attente")).toEqual(["verifie", "refuse"]);
  });

  it("ne permet que la revalidation d'un club refusé", () => {
    expect(availableDecisions("refuse")).toEqual(["verifie"]);
  });

  it.each(["verifie", "suspendu"] as const)("n'offre aucune décision pour %s", (status) => {
    expect(availableDecisions(status)).toEqual([]);
  });
});

describe("formatAge", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  const ago = (hours: number): string => new Date(now.getTime() - hours * 3_600_000).toISOString();

  it.each([
    [0.5, "moins d'1 h"],
    [5, "5 h"],
    [26, "1 j 2 h"],
    [48, "2 j"],
    [-1, "moins d'1 h"],
  ])("une demande vieille de %s h s'affiche « %s »", (hours, expected) => {
    expect(formatAge(ago(hours), now)).toBe(expected);
  });
});
