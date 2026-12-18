import { Router } from "express";

import { adminClubRouter } from "./admin-club.routes.js";
import { authRouter } from "./auth.routes.js";
import { clubRouter } from "./club.routes.js";
import { communeRouter } from "./commune.routes.js";
import { healthRouter } from "./health.routes.js";
import { profileRouter } from "./profile.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/clubs", clubRouter);
apiRouter.use("/communes", communeRouter);
apiRouter.use("/profiles", profileRouter);
apiRouter.use("/admin/clubs", adminClubRouter);
