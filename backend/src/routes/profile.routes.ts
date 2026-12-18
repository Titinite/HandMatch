import { Router } from "express";

import { registerProfile } from "../controllers/profile.controller.js";

export const profileRouter = Router();

profileRouter.post("/register", registerProfile);
