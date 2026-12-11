import type { DestinationStream, LoggerOptions } from "pino";
import { pino } from "pino";

import { config } from "../config/env.js";

/**
 * Sérialise une erreur sans ses propriétés supplémentaires : l'erreur PostgreSQL 23505
 * contient par exemple `detail`, qui reprend l'email de l'utilisateur.
 */
function serializeError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) {
    return { type: typeof error };
  }
  const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
  return { type: error.name, message: error.message, code, stack: error.stack };
}

// Filet de sécurité : aucun de ces champs ne doit être journalisé, même par erreur.
const REDACTED_PATHS = [
  "password",
  "email",
  "token",
  "*.password",
  "*.email",
  "*.token",
  "req.headers.cookie",
  "req.headers.authorization",
];

export function createLogger(overrides: LoggerOptions = {}, destination?: DestinationStream) {
  const options: LoggerOptions = {
    level: config.LOG_LEVEL,
    redact: { paths: REDACTED_PATHS, censor: "[masqué]" },
    serializers: { err: serializeError },
    // Sortie lisible en développement, JSON structuré ailleurs.
    ...(destination === undefined && config.NODE_ENV === "development"
      ? { transport: { target: "pino-pretty" } }
      : {}),
    ...overrides,
  };
  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();
