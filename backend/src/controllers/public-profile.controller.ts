import type { Request, Response } from "express";
import { z } from "zod";

import * as publicProfileService from "../services/public-profile.service.js";
import { AppError } from "../utils/app-error.js";

const paramsSchema = z.object({ slug: z.string().max(120) });

export async function getPublicProfile(req: Request, res: Response): Promise<void> {
  const { slug } = paramsSchema.parse(req.params);
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
  }
  const profile = await publicProfileService.getPublicProfile(slug, {
    userId: req.auth.userId,
    role: req.auth.role,
  });
  res.status(200).json({ profile });
}
