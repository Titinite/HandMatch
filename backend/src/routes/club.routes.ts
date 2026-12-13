import { Router } from "express";

import { registerClub } from "../controllers/club.controller.js";
import { getOwnClub } from "../controllers/own-club.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

export const clubRouter = Router();

clubRouter.post("/register", registerClub);
clubRouter.get("/me", requireAuth, requireRole("club"), getOwnClub);
