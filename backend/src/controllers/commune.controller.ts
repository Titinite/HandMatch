import type { Request, Response } from "express";

import { searchCommunesQuerySchema } from "../schemas/commune.schema.js";
import * as communeService from "../services/commune.service.js";

export async function searchCommunes(req: Request, res: Response): Promise<void> {
  const { q } = searchCommunesQuerySchema.parse(req.query);
  res.status(200).json({ communes: await communeService.suggestCommunes(q) });
}
