import { describe, expect, it } from "vitest";

import type { VerificationStatus } from "./club-status.js";
import { canEditProfile, statusAfterFfhbChange } from "./club-profile.js";

describe("canEditProfile", () => {
  it.each<[VerificationStatus, boolean]>([
    ["en_attente", true],
    ["verifie", true],
    ["refuse", true],
    ["suspendu", false],
  ])("statut %s : modification autorisée = %s", (status, expected) => {
    expect(canEditProfile(status)).toBe(expected);
  });
});

describe("statusAfterFfhbChange", () => {
  it.each<[VerificationStatus, VerificationStatus]>([
    ["verifie", "en_attente"],
    ["refuse", "en_attente"],
    ["en_attente", "en_attente"],
    ["suspendu", "suspendu"],
  ])("un club %s passe à %s", (status, expected) => {
    expect(statusAfterFfhbChange(status)).toBe(expected);
  });
});
