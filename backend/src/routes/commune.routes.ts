import { Router } from "express";

import { searchCommunes } from "../controllers/commune.controller.js";

// Public : le référentiel sert aux formulaires d'inscription, avant toute connexion.
export const communeRouter = Router();

communeRouter.get("/", searchCommunes);
