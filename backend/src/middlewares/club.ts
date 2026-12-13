import type { Request, RequestHandler } from "express";

import { CLUB_NOT_VERIFIED_MESSAGES, canPublishOffers } from "../domain/club-status.js";
import type { ClubAccess } from "../repositories/own-club.repository.js";
import { findClubAccessByUserId } from "../repositories/own-club.repository.js";
import { AppError } from "../utils/app-error.js";

async function loadClub(req: Request): Promise<ClubAccess> {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
  }
  const club = await findClubAccessByUserId(req.auth.userId);
  if (!club) {
    throw new AppError(404, "CLUB_NOT_FOUND", "Aucun club n'est associé à ce compte");
  }
  return club;
}

/** Charge le club du compte dans `req.club`. À placer après `requireAuth` et `requireRole("club")`. */
export const requireClub: RequestHandler = async (req, _res, next) => {
  req.club = await loadClub(req);
  next();
};

/**
 * Réserve une action aux clubs vérifiés : 403 `CLUB_NOT_VERIFIED` sinon.
 * Le statut vient toujours de la base. À placer après `requireAuth` et `requireRole("club")`.
 */
export const requireVerifiedClub: RequestHandler = async (req, _res, next) => {
  const club = await loadClub(req);
  const { verificationStatus } = club;

  if (!canPublishOffers(verificationStatus)) {
    throw new AppError(403, "CLUB_NOT_VERIFIED", CLUB_NOT_VERIFIED_MESSAGES[verificationStatus], {
      verificationStatus,
    });
  }

  req.club = club;
  next();
};
