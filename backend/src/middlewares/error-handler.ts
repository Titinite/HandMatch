import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

import { AppError } from "../utils/app-error.js";
import { logger } from "../utils/logger.js";

/** Statut 4xx porté par les erreurs de l'analyseur de corps (body-parser), sinon `null`. */
function getClientErrorStatus(error: unknown): number | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return error.status;
  }
  return null;
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof ZodError) {
    return new AppError(
      400,
      "VALIDATION_ERROR",
      "Les données envoyées sont invalides",
      error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    );
  }
  // Corps JSON invalide, levé par express.json().
  if (error instanceof SyntaxError && "body" in error) {
    return new AppError(400, "INVALID_JSON", "Le corps de la requête n'est pas un JSON valide");
  }
  const clientStatus = getClientErrorStatus(error);
  if (clientStatus === 413) {
    return new AppError(413, "PAYLOAD_TOO_LARGE", "Le corps de la requête est trop volumineux");
  }
  if (clientStatus !== null) {
    return new AppError(clientStatus, "BAD_REQUEST", "Requête invalide");
  }
  return new AppError(500, "INTERNAL_ERROR", "Une erreur interne est survenue");
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", "Ressource introuvable"));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const appError = toAppError(error);

  if (appError.statusCode >= 500) {
    logger.error({ err: error }, "Erreur interne non gérée");
  }

  // Jamais de stack trace ni de détail technique dans la réponse, quel que soit l'environnement.
  res.status(appError.statusCode).json({
    code: appError.code,
    message: appError.message,
    details: appError.details ?? null,
  });
};
