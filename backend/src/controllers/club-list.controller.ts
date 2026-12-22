import type { Request, Response } from "express";

import { listPublicClubsQuerySchema } from "../schemas/club-list.schema.js";
import * as clubListService from "../services/club-list.service.js";

export async function listPublicClubs(req: Request, res: Response): Promise<void> {
  const query = listPublicClubsQuerySchema.parse(req.query);
  res.status(200).json(await clubListService.listPublicClubs(query));
}
