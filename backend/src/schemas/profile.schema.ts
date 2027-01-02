import { z } from "zod";

import { isPlausibleBirthDate } from "../domain/age.js";
import { CLUB_LEVEL_CODES } from "../domain/club-levels.js";
import { normalizeFrenchMobile } from "../domain/phone.js";
import { PROFILE_GENDER_CODES } from "../domain/profile-gender.js";
import { POSITION_CODES } from "../domain/profile-positions.js";
import { PROFILE_ROLES } from "../domain/roles.js";
import { emailSchema, passwordSchema } from "./auth.schema.js";
import { staffFieldsShape } from "./profile-staff.schema.js";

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
  gender: z.enum(PROFILE_GENDER_CODES, {
    error: (issue) => (issue.input === undefined ? "Genre requis" : "Genre invalide"),
  }),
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

const phoneSchema = z
  .string({ error: "Numéro de téléphone invalide" })
  .trim()
  .transform((value, ctx) => {
    if (value === "") {
      return null;
    }
    const normalized = normalizeFrenchMobile(value);
    if (normalized === null) {
      ctx.issues.push({
        code: "custom",
        message: "Numéro de mobile français invalide (06 ou 07)",
        input: value,
      });
      return z.NEVER;
    }
    return normalized;
  })
  .nullable();

const aboutSchema = z
  .string({ error: "Présentation invalide" })
  .trim()
  .max(2000, "La présentation ne doit pas dépasser 2000 caractères")
  .transform((value) => (value === "" ? null : value))
  .nullable();

/**
 * Modification partielle de son propre profil. Les champs inconnus (id, statut, slug, rôle,
 * date de naissance...) sont ignorés : le profil modifié est toujours celui de la session.
 */
export const updateProfileSchema = z
  .object({
    firstName: nameSchema("Prénom").optional(),
    lastName: nameSchema("Nom").optional(),
    gender: z.enum(PROFILE_GENDER_CODES, { error: "Genre invalide" }).optional(),
    phone: phoneSchema.optional(),
    communeId: z.uuid({ error: "Commune requise" }).optional(),
    mobilityKm: z
      .number({ error: "Mobilité invalide" })
      .int("La mobilité doit être un nombre entier de kilomètres")
      .min(0, "La mobilité ne peut pas être négative")
      .max(200, "La mobilité ne peut pas dépasser 200 km")
      .optional(),
    positions: z
      .array(z.enum(POSITION_CODES, { error: "Poste invalide" }), { error: "Postes invalides" })
      .max(POSITION_CODES.length, "Postes invalides")
      .refine((values) => new Set(values).size === values.length, "Un poste est en double")
      .optional(),
    soughtLevels: z
      .array(z.enum(CLUB_LEVEL_CODES, { error: "Niveau invalide" }), {
        error: "Niveaux invalides",
      })
      .max(CLUB_LEVEL_CODES.length, "Niveaux invalides")
      .refine((values) => new Set(values).size === values.length, "Un niveau est en double")
      .optional(),
    about: aboutSchema.optional(),
    isAvailable: z.boolean({ error: "Disponibilité invalide" }).optional(),
    ...staffFieldsShape,
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: "Aucune modification fournie",
  });
