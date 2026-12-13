import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Refuse les requêtes modifiantes émises depuis un autre site (défense CSRF en profondeur).
 * Les navigateurs indiquent la provenance dans `Sec-Fetch-Site` ; une origine listée dans
 * `allowedOrigins` (les mêmes que CORS) reste acceptée. Les clients hors navigateur
 * n'envoient pas cet en-tête : ils ne portent pas le cookie d'une victime, donc ne sont pas visés.
 */
export function createCrossSiteGuard(allowedOrigins: readonly string[]): RequestHandler {
  return (req, _res, next) => {
    const site = req.get("Sec-Fetch-Site");
    const isCrossSite = site === "cross-site" || site === "same-site";

    if (!SAFE_METHODS.has(req.method) && isCrossSite) {
      const origin = req.get("Origin") ?? "";
      if (!allowedOrigins.includes(origin)) {
        throw new AppError(403, "CROSS_SITE_REQUEST", "Requête inter-sites refusée");
      }
    }
    next();
  };
}
