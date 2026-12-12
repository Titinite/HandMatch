import { Router } from "express";

import { registerClub } from "../controllers/club.controller.js";

export const clubRouter = Router();

clubRouter.post("/register", registerClub);
