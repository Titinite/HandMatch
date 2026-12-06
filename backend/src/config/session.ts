import { config } from "./env.js";

export const SESSION_COOKIE_NAME = "handmatch_session";
export const SESSION_DURATION_SECONDS = config.SESSION_DURATION_DAYS * 24 * 60 * 60;
