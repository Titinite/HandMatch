import type { Request, Response } from "express";
import { z } from "zod";

import * as publicClubService from "../services/public-club.service.js";

const paramsSchema = z.object({ slug: z.string().max(120) });

export async function getPublicClub(req: Request, res: Response): Promise<void> {
  const { slug } = paramsSchema.parse(req.params);
  const club = await publicClubService.getPublicClub(slug);
  res.status(200).json({ club });
}
