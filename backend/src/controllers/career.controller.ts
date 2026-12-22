import type { Request, Response } from "express";

import { careerEntryParamsSchema, careerEntrySchema } from "../schemas/career.schema.js";
import * as careerService from "../services/career.service.js";

/** L'entrée est toujours celle du compte de la session : aucun identifiant de profil n'est lu. */
function userId(req: Request): string {
  return req.auth?.userId ?? "";
}

export async function listCareer(req: Request, res: Response): Promise<void> {
  res.status(200).json({ entries: await careerService.listCareer(userId(req)) });
}

export async function addCareerEntry(req: Request, res: Response): Promise<void> {
  const input = careerEntrySchema.parse(req.body);
  res.status(201).json({ entry: await careerService.addCareerEntry(userId(req), input) });
}

export async function replaceCareerEntry(req: Request, res: Response): Promise<void> {
  const { id } = careerEntryParamsSchema.parse(req.params);
  const input = careerEntrySchema.parse(req.body);
  res.status(200).json({ entry: await careerService.replaceCareerEntry(userId(req), id, input) });
}

export async function removeCareerEntry(req: Request, res: Response): Promise<void> {
  const { id } = careerEntryParamsSchema.parse(req.params);
  await careerService.removeCareerEntry(userId(req), id);
  res.status(204).end();
}
