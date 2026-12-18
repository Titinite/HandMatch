import type { Request, Response } from "express";

import { registerProfileSchema } from "../schemas/profile.schema.js";
import * as profileService from "../services/profile.service.js";
import { signSession } from "../services/token.service.js";
import { setSessionCookie } from "../utils/session-cookie.js";

export async function registerProfile(req: Request, res: Response): Promise<void> {
  const input = registerProfileSchema.parse(req.body);
  const { user, profile } = await profileService.registerProfile(input);
  setSessionCookie(res, await signSession({ userId: user.id, role: user.role }));
  // Réponse minimale : ni nom de famille ni date de naissance.
  res.status(201).json({
    user: { id: user.id, email: user.email, role: user.role },
    profile: {
      id: profile.id,
      slug: profile.slug,
      firstName: profile.firstName,
      status: profile.status,
    },
  });
}
