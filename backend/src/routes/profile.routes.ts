import { Router } from "express";

import {
  addCareerEntry,
  listCareer,
  removeCareerEntry,
  replaceCareerEntry,
} from "../controllers/career.controller.js";
import { getOwnProfile, updateOwnProfile } from "../controllers/own-profile.controller.js";
import { registerProfile } from "../controllers/profile.controller.js";
import { listPublicProfiles } from "../controllers/profile-list.controller.js";
import { getPublicProfile } from "../controllers/public-profile.controller.js";
import { PROFILE_ROLES } from "../domain/roles.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

export const profileRouter = Router();

/** Réservé aux comptes joueur, entraîneur et bénévole. */
const profileOnly = [requireAuth, requireRole(...PROFILE_ROLES)];

profileRouter.post("/register", registerProfile);
// Réservée aux clubs vérifiés et aux administrateurs : l'accès est décidé par le service.
profileRouter.get("/", requireAuth, listPublicProfiles);
profileRouter.get("/me", ...profileOnly, getOwnProfile);
profileRouter.patch("/me", ...profileOnly, updateOwnProfile);
profileRouter.get("/me/career", ...profileOnly, listCareer);
profileRouter.post("/me/career", ...profileOnly, addCareerEntry);
profileRouter.put("/me/career/:id", ...profileOnly, replaceCareerEntry);
profileRouter.delete("/me/career/:id", ...profileOnly, removeCareerEntry);
// En dernier : `/me` doit être résolu avant le paramètre `:slug`. L'accès (club vérifié,
// administrateur ou propriétaire) est décidé par le service.
profileRouter.get("/:slug", requireAuth, getPublicProfile);
