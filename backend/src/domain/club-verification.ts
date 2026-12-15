import type { VerificationStatus } from "./club-status.js";

export const VERIFICATION_DECISIONS = ["verifie", "refuse"] as const;

export type VerificationDecision = (typeof VERIFICATION_DECISIONS)[number];

/** Entrée de journal créée quand un club modifie son numéro FFHB (pas une décision d'administrateur). */
export const FFHB_CHANGE_EVENT = "modification_ffhb";

export type VerificationEventType = VerificationDecision | typeof FFHB_CHANGE_EVENT;

/** Objectif d'activation annoncé aux clubs (ADR-0010). */
export const VERIFICATION_TARGET_HOURS = 48;

/** À partir de ce délai, une demande est signalée comme proche de l'échéance. */
export const VERIFICATION_WARNING_HOURS = 36;

export type VerificationUrgency = "ok" | "soon" | "overdue";

/**
 * Un club en attente se tranche (validation ou refus) ; un refus peut être revu en validation
 * après contestation. La suspension et son retrait relèvent de l'epic modération.
 */
export function isDecisionAllowed(
  current: VerificationStatus,
  decision: VerificationDecision,
): boolean {
  if (current === "en_attente") {
    return true;
  }
  return current === "refuse" && decision === "verifie";
}

export function getVerificationUrgency(
  requestedAt: Date,
  now: Date = new Date(),
): VerificationUrgency {
  const hours = (now.getTime() - requestedAt.getTime()) / 3_600_000;
  if (hours >= VERIFICATION_TARGET_HOURS) {
    return "overdue";
  }
  return hours >= VERIFICATION_WARNING_HOURS ? "soon" : "ok";
}
