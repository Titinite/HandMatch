import type { Request, Response } from "express";

import { listPublicProfilesQuerySchema } from "../schemas/profile-list.schema.js";
import * as profileListService from "../services/profile-list.service.js";
import { AppError } from "../utils/app-error.js";

export async function listPublicProfiles(req: Request, res: Response): Promise<void> {
  const query = listPublicProfilesQuerySchema.parse(req.query);
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
  }
  const result = await profileListService.listPublicProfiles(query, {
    userId: req.auth.userId,
    role: req.auth.role,
  });
  res.status(200).json(result);
}
