import type { Request, RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

import { AppError } from "../utils/app-error.js";

export interface LimitRule {
  windowMs: number;
  limit: number;
}

export interface RateLimitRules {
  global: LimitRule;
  login: LimitRule;
  register: LimitRule;
}

const MINUTE = 60_000;

export const DEFAULT_RATE_LIMITS: RateLimitRules = {
  global: { windowMs: 15 * MINUTE, limit: 300 },
  login: { windowMs: 15 * MINUTE, limit: 10 },
  register: { windowMs: 60 * MINUTE, limit: 5 },
};

function createLimiter(
  rule: LimitRule,
  options: { skipSuccessfulRequests?: boolean; skip?: (req: Request) => boolean } = {},
): RequestHandler {
  return rateLimit({
    windowMs: rule.windowMs,
    limit: rule.limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new AppError(429, "TOO_MANY_REQUESTS", "Trop de requêtes, réessaie dans quelques minutes."),
      );
    },
    ...options,
  });
}

/** Crée des limiteurs neufs (compteurs en mémoire) : un jeu par application. */
export function createRateLimits(
  overrides: Partial<RateLimitRules> = {},
): Record<keyof RateLimitRules, RequestHandler> {
  const rules = { ...DEFAULT_RATE_LIMITS, ...overrides };

  return {
    // Le point de santé est interrogé en continu par Docker et la supervision.
    global: createLimiter(rules.global, { skip: (req) => req.path.startsWith("/health") }),
    // Seuls les échecs comptent : un utilisateur légitime n'est jamais bloqué par ses succès.
    login: createLimiter(rules.login, { skipSuccessfulRequests: true }),
    register: createLimiter(rules.register),
  };
}
