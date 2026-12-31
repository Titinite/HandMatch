import type { Request, RequestHandler } from "express";

import { assertVerifiedClub, loadClubAccess } from "../services/club-access.service.js";
import { AppError } from "../utils/app-error.js";

function authenticatedUserId(req: Request): string {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
  }
  return req.auth.userId;
}

/** Charge le club du compte dans `req.club`. À placer après `requireAuth` et `requireRole("club")`. */
export const requireClub: RequestHandler = async (req, _res, next) => {
  req.club = await loadClubAccess(authenticatedUserId(req));
  next();
};

/**
 * Réserve une action aux clubs vérifiés : 403 `CLUB_NOT_VERIFIED` sinon.
 * Le statut vient toujours de la base. À placer après `requireAuth` et `requireRole("club")`.
 */
export const requireVerifiedClub: RequestHandler = async (req, _res, next) => {
  req.club = await assertVerifiedClub(authenticatedUserId(req));
  next();
};
