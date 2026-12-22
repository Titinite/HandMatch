import { Router } from "express";

import { listPublicClubs } from "../controllers/club-list.controller.js";
import { registerClub } from "../controllers/club.controller.js";
import { getOwnClub, updateOwnClub } from "../controllers/own-club.controller.js";
import { getPublicClub } from "../controllers/public-club.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

export const clubRouter = Router();

clubRouter.get("/", listPublicClubs);
clubRouter.post("/register", registerClub);
clubRouter.get("/me", requireAuth, requireRole("club"), getOwnClub);
clubRouter.patch("/me", requireAuth, requireRole("club"), updateOwnClub);
// En dernier : `/me` doit être résolu avant le paramètre `:slug`.
clubRouter.get("/:slug", getPublicClub);
