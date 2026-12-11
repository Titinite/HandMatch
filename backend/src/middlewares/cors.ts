import type { RequestHandler } from "express";
import cors from "cors";

/**
 * CORS restrictif : seules les origines de la liste reçoivent les en-têtes d'autorisation.
 * Les requêtes sans en-tête Origin (même origine, outils) ne sont pas concernées.
 */
export function createCors(allowedOrigins: readonly string[]): RequestHandler {
  return cors({
    origin: (origin, callback) => {
      callback(null, origin !== undefined && allowedOrigins.includes(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    maxAge: 600,
  });
}
