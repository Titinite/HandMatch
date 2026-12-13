import type { AuthContext } from "../middlewares/auth.js";
import type { ClubAccess } from "../repositories/own-club.repository.js";

declare module "express-serve-static-core" {
  interface Request {
    /** Renseigné par `requireAuth` quand la session est valide. */
    auth?: AuthContext;
    /** Renseigné par `requireClub` et `requireVerifiedClub` : club du compte connecté. */
    club?: ClubAccess;
  }
}
