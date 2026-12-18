import type { Request, Response } from "express";

import type { Club } from "../repositories/club.repository.js";
import { registerClubSchema } from "../schemas/club.schema.js";
import * as clubService from "../services/club.service.js";
import { signSession } from "../services/token.service.js";
import { setSessionCookie } from "../utils/session-cookie.js";

function toClubResponse(club: Club): Club {
  return {
    id: club.id,
    name: club.name,
    city: club.city,
    communeId: club.communeId,
    verificationStatus: club.verificationStatus,
    teams: club.teams.map((team) => ({
      id: team.id,
      name: team.name,
      level: team.level,
      gender: team.gender,
    })),
  };
}

export async function registerClub(req: Request, res: Response): Promise<void> {
  const input = registerClubSchema.parse(req.body);
  const { user, club } = await clubService.registerClub(input);
  setSessionCookie(res, await signSession({ userId: user.id, role: user.role }));
  res.status(201).json({
    user: { id: user.id, email: user.email, role: user.role },
    club: toClubResponse(club),
  });
}
