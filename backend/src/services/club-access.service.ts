import { CLUB_NOT_VERIFIED_MESSAGES, canPublishOffers } from "../domain/club-status.js";
import type { ClubAccess } from "../repositories/own-club.repository.js";
import { findClubAccessByUserId } from "../repositories/own-club.repository.js";
import { AppError } from "../utils/app-error.js";

/** Club du compte, ou 404 `CLUB_NOT_FOUND`. */
export async function loadClubAccess(userId: string): Promise<ClubAccess> {
  const club = await findClubAccessByUserId(userId);
  if (!club) {
    throw new AppError(404, "CLUB_NOT_FOUND", "Aucun club n'est associé à ce compte");
  }
  return club;
}

/** Club du compte, s'il est vérifié : 403 `CLUB_NOT_VERIFIED` sinon. Le statut vient toujours de la base. */
export async function assertVerifiedClub(userId: string): Promise<ClubAccess> {
  const club = await loadClubAccess(userId);
  const { verificationStatus } = club;

  if (!canPublishOffers(verificationStatus)) {
    throw new AppError(403, "CLUB_NOT_VERIFIED", CLUB_NOT_VERIFIED_MESSAGES[verificationStatus], {
      verificationStatus,
    });
  }
  return club;
}
