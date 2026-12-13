import { describe, expect, it } from "vitest";

import type { VerificationStatus } from "./club-status.js";
import type { VerificationDecision } from "./club-verification.js";
import { getVerificationUrgency, isDecisionAllowed } from "./club-verification.js";

describe("isDecisionAllowed", () => {
  const cases: [VerificationStatus, VerificationDecision, boolean][] = [
    ["en_attente", "verifie", true],
    ["en_attente", "refuse", true],
    ["refuse", "verifie", true],
    ["refuse", "refuse", false],
    ["verifie", "verifie", false],
    ["verifie", "refuse", false],
    ["suspendu", "verifie", false],
    ["suspendu", "refuse", false],
  ];

  it.each(cases)("%s puis %s : autorisé = %s", (current, decision, expected) => {
    expect(isDecisionAllowed(current, decision)).toBe(expected);
  });
});

describe("getVerificationUrgency", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  const hoursAgo = (hours: number): Date => new Date(now.getTime() - hours * 3_600_000);

  it.each([
    [2, "ok"],
    [35.9, "ok"],
    [36, "soon"],
    [47.9, "soon"],
    [48, "overdue"],
    [120, "overdue"],
  ] as const)("une demande vieille de %s h est « %s »", (hours, expected) => {
    expect(getVerificationUrgency(hoursAgo(hours), now)).toBe(expected);
  });
});
