import { Router } from "express";

import { decideClub, getClub, getStats, listClubs } from "../controllers/admin-club.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

export const adminClubRouter = Router();

// Section réservée aux administrateurs : 401 sans session, 403 pour un autre rôle.
adminClubRouter.use(requireAuth, requireRole("admin"));

adminClubRouter.get("/", listClubs);
adminClubRouter.get("/stats", getStats);
adminClubRouter.get("/:id", getClub);
adminClubRouter.post("/:id/decision", decideClub);
