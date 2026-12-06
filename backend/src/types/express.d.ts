import type { AuthContext } from "../middlewares/auth.js";

declare module "express-serve-static-core" {
  interface Request {
    /** Renseigné par `requireAuth` quand la session est valide. */
    auth?: AuthContext;
  }
}
