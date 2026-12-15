import type { VerificationStatus } from "../domain/club-status.js";
import type { VerificationDecision, VerificationUrgency } from "../domain/club-verification.js";
import { getVerificationUrgency, isDecisionAllowed } from "../domain/club-verification.js";
import type {
  AdminClubDetail,
  AdminClubSummary,
  StatusCounts,
} from "../repositories/admin-club.repository.js";
import {
  applyDecision,
  countClubsByStatus,
  findClubForReview,
  listClubsByStatus,
} from "../repositories/admin-club.repository.js";
import { AppError } from "../utils/app-error.js";

export interface AdminClubListItem extends AdminClubSummary {
  urgency: VerificationUrgency;
}

export async function listClubs(
  status: "en_attente" | "refuse",
  now: Date = new Date(),
): Promise<AdminClubListItem[]> {
  const clubs = await listClubsByStatus(status);
  return clubs.map((club) => ({
    ...club,
    // L'échéance de 48 h ne concerne que les demandes en attente.
    urgency: status === "en_attente" ? getVerificationUrgency(club.requestedAt, now) : "ok",
  }));
}

export function getStats(): Promise<StatusCounts> {
  return countClubsByStatus();
}

export async function getClubDetail(id: string): Promise<AdminClubDetail> {
  const club = await findClubForReview(id);
  if (!club) {
    throw new AppError(404, "CLUB_NOT_FOUND", "Club introuvable");
  }
  return club;
}

export async function decide(input: {
  clubId: string;
  adminId: string;
  decision: VerificationDecision;
  note: string | undefined;
}): Promise<AdminClubDetail> {
  const club = await getClubDetail(input.clubId);
  const expectedStatus: VerificationStatus = club.verificationStatus;

  if (!isDecisionAllowed(expectedStatus, input.decision)) {
    throw new AppError(
      409,
      "DECISION_NOT_ALLOWED",
      "Cette décision n'est pas possible pour le statut actuel du club",
      { verificationStatus: expectedStatus },
    );
  }

  const applied = await applyDecision({
    clubId: input.clubId,
    adminId: input.adminId,
    decision: input.decision,
    // Le motif n'a de sens que pour un refus ; il est conservé dans le journal.
    note: input.decision === "refuse" ? (input.note ?? null) : null,
    expectedStatus,
  });
  if (!applied) {
    throw new AppError(
      409,
      "CLUB_STATUS_CHANGED",
      "Le statut du club a changé entre-temps : rechargez la fiche",
    );
  }

  return getClubDetail(input.clubId);
}
