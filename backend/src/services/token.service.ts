import { jwtVerify, SignJWT } from "jose";

import { config } from "../config/env.js";
import { SESSION_DURATION_SECONDS } from "../config/session.js";
import type { Role } from "../domain/roles.js";
import { isRole } from "../domain/roles.js";

const SECRET = new TextEncoder().encode(config.JWT_SECRET);
const ISSUER = "handmatch";
const ALGORITHM = "HS256";

export interface SessionClaims {
  userId: string;
  role: Role;
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ role: claims.role })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(claims.userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(SECRET);
}

/** Retourne les informations de session si le jeton est valide, sinon `null`. */
export async function verifySession(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET, {
      issuer: ISSUER,
      algorithms: [ALGORITHM],
    });
    const role = payload.role;
    if (typeof payload.sub !== "string" || typeof role !== "string" || !isRole(role)) {
      return null;
    }
    return { userId: payload.sub, role };
  } catch {
    return null;
  }
}
