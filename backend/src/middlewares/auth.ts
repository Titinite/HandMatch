import type { RequestHandler } from "express";

import { SESSION_COOKIE_NAME } from "../config/session.js";
import type { Role } from "../domain/roles.js";
import { verifySession } from "../services/token.service.js";
import { AppError } from "../utils/app-error.js";

export interface AuthContext {
  userId: string;
  role: Role;
}

/** Exige une session valide ; renseigne `req.auth`. Sinon : 401. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const token = cookies?.[SESSION_COOKIE_NAME];
  const claims = typeof token === "string" ? await verifySession(token) : null;

  if (!claims) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
  }

  req.auth = { userId: claims.userId, role: claims.role };
  next();
};

/** Exige l'un des rôles donnés. À placer après `requireAuth`. Sinon : 403. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
    }
    if (!roles.includes(req.auth.role)) {
      throw new AppError(403, "FORBIDDEN", "Accès refusé");
    }
    next();
  };
}
