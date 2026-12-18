import type { Request, Response } from "express";

import type { OwnClub } from "../repositories/own-club.repository.js";
import { updateClubSchema } from "../schemas/club.schema.js";
import * as ownClubService from "../services/own-club.service.js";

/** Le motif n'est montré au club que lorsqu'il explique un refus ou une suspension. */
function toResponse(club: OwnClub): OwnClub {
  const showNote = club.verificationStatus === "refuse" || club.verificationStatus === "suspendu";
  return {
    id: club.id,
    name: club.name,
    city: club.city,
    communeId: club.communeId,
    ffhbNumber: club.ffhbNumber,
    contactEmail: club.contactEmail,
    foundedOn: club.foundedOn,
    verificationStatus: club.verificationStatus,
    verificationNote: showNote ? club.verificationNote : null,
    teams: club.teams.map((team) => ({
      id: team.id,
      name: team.name,
      level: team.level,
      gender: team.gender,
    })),
  };
}

export async function getOwnClub(req: Request, res: Response): Promise<void> {
  const club = await ownClubService.getOwnClub(req.auth?.userId ?? "");
  res.status(200).json({ club: toResponse(club) });
}

export async function updateOwnClub(req: Request, res: Response): Promise<void> {
  const patch = updateClubSchema.parse(req.body);
  const club = await ownClubService.updateOwnClub(req.auth?.userId ?? "", patch);
  res.status(200).json({ club: toResponse(club) });
}
