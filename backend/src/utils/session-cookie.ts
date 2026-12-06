import type { CookieOptions, Response } from "express";

import { config } from "../config/env.js";
import { SESSION_COOKIE_NAME, SESSION_DURATION_SECONDS } from "../config/session.js";

const baseOptions: CookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...baseOptions,
    maxAge: SESSION_DURATION_SECONDS * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, baseOptions);
}
