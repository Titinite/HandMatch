import { z } from "zod";

import {
  AGE_CATEGORY_CODES,
  AVAILABILITY_SLOT_CODES,
  OTHER_FUNCTION_LABEL_MAX,
  QUALIFICATION_MIN_YEAR,
  QUALIFICATION_TITLE_MAX,
  QUALIFICATIONS_MAX,
  STAFF_FUNCTION_CODES,
} from "../domain/profile-staff.js";

function uniqueCodes<const T extends readonly [string, ...string[]]>(codes: T, message: string) {
  return z
    .array(z.enum(codes, { error: message }), { error: message })
    .max(codes.length, message)
    .refine((values) => new Set(values).size === values.length, message);
}

const CONTROL_CHARACTERS = /\p{Cc}/u;

const otherFunctionLabelSchema = z
  .string({ error: "Libellé invalide" })
  .trim()
  .max(
    OTHER_FUNCTION_LABEL_MAX,
    `Le libellé ne doit pas dépasser ${String(OTHER_FUNCTION_LABEL_MAX)} caractères`,
  )
  .refine((value) => !CONTROL_CHARACTERS.test(value), "Libellé invalide")
  .transform((value) => (value === "" ? null : value))
  .nullable();

const qualificationSchema = z
  .object({
    title: z
      .string({ error: "Intitulé requis" })
      .trim()
      .min(1, "Intitulé requis")
      .max(QUALIFICATION_TITLE_MAX, "Intitulé trop long")
      .refine((value) => !CONTROL_CHARACTERS.test(value), "Intitulé invalide"),
    year: z
      .number({ error: "Année invalide" })
      .int("Année invalide")
      .min(QUALIFICATION_MIN_YEAR, "Année invalide")
      .nullable()
      .default(null),
  })
  .refine(
    (qualification) =>
      qualification.year === null || qualification.year <= new Date().getFullYear(),
    {
      error: "Année invalide",
      path: ["year"],
    },
  );

/** Champs des entraîneurs et bénévoles ; leurs listes remplacent les listes existantes. */
export const staffFieldsShape = {
  functions: uniqueCodes(STAFF_FUNCTION_CODES, "Fonctions invalides").optional(),
  otherFunctionLabel: otherFunctionLabelSchema.optional(),
  ageCategories: uniqueCodes(AGE_CATEGORY_CODES, "Catégories invalides").optional(),
  availabilitySlots: uniqueCodes(AVAILABILITY_SLOT_CODES, "Créneaux invalides").optional(),
  qualifications: z
    .array(qualificationSchema, { error: "Qualifications invalides" })
    .max(QUALIFICATIONS_MAX, `${String(QUALIFICATIONS_MAX)} qualifications au maximum`)
    .optional(),
};
