import type { Request, Response } from "express";

import {
  clubIdParamsSchema,
  decisionSchema,
  listClubsQuerySchema,
} from "../schemas/admin-club.schema.js";
import * as adminClubService from "../services/admin-club.service.js";

export async function listClubs(req: Request, res: Response): Promise<void> {
  const { status } = listClubsQuerySchema.parse(req.query);
  res.status(200).json({ clubs: await adminClubService.listClubs(status) });
}

export async function getStats(_req: Request, res: Response): Promise<void> {
  res.status(200).json({ counts: await adminClubService.getStats() });
}

export async function getClub(req: Request, res: Response): Promise<void> {
  const { id } = clubIdParamsSchema.parse(req.params);
  res.status(200).json({ club: await adminClubService.getClubDetail(id) });
}

export async function decideClub(req: Request, res: Response): Promise<void> {
  const { id } = clubIdParamsSchema.parse(req.params);
  const { decision, note } = decisionSchema.parse(req.body);
  const club = await adminClubService.decide({
    clubId: id,
    adminId: req.auth?.userId ?? "",
    decision,
    note,
  });
  res.status(200).json({ club });
}
