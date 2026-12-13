import { Router } from "express";

import { adminClubRouter } from "./admin-club.routes.js";
import { authRouter } from "./auth.routes.js";
import { clubRouter } from "./club.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/clubs", clubRouter);
apiRouter.use("/admin/clubs", adminClubRouter);
