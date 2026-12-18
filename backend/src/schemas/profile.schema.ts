import { z } from "zod";

import { isPlausibleBirthDate } from "../domain/age.js";
import { PROFILE_ROLES } from "../domain/roles.js";
import { emailSchema, passwordSchema } from "./auth.schema.js";

/** Date de naissance : réelle, passée, au plus 100 ans. Valide aussi côté serveur ce que le formulaire annonce. */
export const dateOfBirthSchema = z.iso.date().refine((date) => isPlausibleBirthDate(date), {
  message: "Date de naissance invalide",
});

/** Lettres (accentuées), espaces, tirets, apostrophes et points : « Jean-Pierre », « N'Diaye », « de la Cruz ». */
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}' ’.-]*$/u;

function nameSchema(label: string) {
  return z
    .string({ error: `${label} requis` })
    .trim()
    .min(1, `${label} requis`)
    .max(60, `${label} trop long`)
    .regex(NAME_PATTERN, `${label} invalide`);
}

/** Les champs inconnus (statut, slug, identifiant...) sont ignorés : le serveur les décide. */
export const registerProfileSchema = z.object({
  firstName: nameSchema("Prénom"),
  lastName: nameSchema("Nom"),
  dateOfBirth: dateOfBirthSchema,
  role: z.enum(PROFILE_ROLES, { error: "Rôle invalide" }),
  email: emailSchema,
  password: passwordSchema,
  acceptedCgu: z.literal(true, {
    error: "Vous devez accepter les conditions générales d'utilisation",
  }),
  acceptedPrivacy: z.literal(true, {
    error: "Vous devez accepter la politique de confidentialité",
  }),
});

export type RegisterProfileInput = z.infer<typeof registerProfileSchema>;
