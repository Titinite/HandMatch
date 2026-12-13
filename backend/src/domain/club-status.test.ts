import { describe, expect, it } from "vitest";

import type { VerificationStatus } from "./club-status.js";
import { canPublishOffers, isPubliclyVisible } from "./club-status.js";

const cases: [VerificationStatus, boolean][] = [
  ["verifie", true],
  ["en_attente", false],
  ["refuse", false],
  ["suspendu", false],
];

describe("règles d'accès selon le statut de vérification", () => {
  it.each(cases)("un club %s : visible du public = %s", (status, expected) => {
    expect(isPubliclyVisible(status)).toBe(expected);
  });

  it.each(cases)("un club %s : peut publier des offres = %s", (status, expected) => {
    expect(canPublishOffers(status)).toBe(expected);
  });
});
