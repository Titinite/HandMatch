import { Router } from "express";

import { getOwnProfile, updateOwnProfile } from "../controllers/own-profile.controller.js";
import { registerProfile } from "../controllers/profile.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { PROFILE_ROLES } from "../domain/roles.js";

export const profileRouter = Router();

profileRouter.post("/register", registerProfile);
profileRouter.get("/me", requireAuth, requireRole(...PROFILE_ROLES), getOwnProfile);
profileRouter.patch("/me", requireAuth, requireRole(...PROFILE_ROLES), updateOwnProfile);
