import { z } from "zod";

import { SELF_REGISTRABLE_ROLES } from "../domain/roles.js";

export const emailSchema = z
  .string({ error: "Adresse email requise" })
  .trim()
  .pipe(z.email({ error: "Adresse email invalide" }).max(254, "Adresse email trop longue"));

export const passwordSchema = z
  .string({ error: "Mot de passe requis" })
  .min(12, "Le mot de passe doit contenir au moins 12 caractères")
  .max(128, "Le mot de passe ne doit pas dépasser 128 caractères");

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(SELF_REGISTRABLE_ROLES, { error: "Rôle invalide" }),
});

export const loginSchema = z.object({
  email: z.string({ error: "Adresse email requise" }).trim().min(1, "Adresse email requise"),
  password: z
    .string({ error: "Mot de passe requis" })
    .min(1, "Mot de passe requis")
    .max(128, "Mot de passe invalide"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
