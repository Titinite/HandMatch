import type { Request, Response } from "express";

import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import * as authService from "../services/auth.service.js";
import { signSession } from "../services/token.service.js";
import type { User } from "../repositories/user.repository.js";
import { clearSessionCookie, setSessionCookie } from "../utils/session-cookie.js";

function toResponse(user: User): { user: { id: string; email: string; role: string } } {
  return { user: { id: user.id, email: user.email, role: user.role } };
}

async function openSession(res: Response, user: User): Promise<void> {
  setSessionCookie(res, await signSession({ userId: user.id, role: user.role }));
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body);
  const user = await authService.register(input);
  await openSession(res, user);
  res.status(201).json(toResponse(user));
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const user = await authService.login(input);
  await openSession(res, user);
  res.status(200).json(toResponse(user));
}

export function logout(_req: Request, res: Response): void {
  clearSessionCookie(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await authService.getCurrentUser(req.auth?.userId ?? "");
  res.status(200).json(toResponse(user));
}
