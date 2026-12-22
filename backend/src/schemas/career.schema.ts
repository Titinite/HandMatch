import { z } from "zod";

import { MAX_CLUB_NAME_LENGTH, MIN_CAREER_YEAR, maxCareerYear } from "../domain/career.js";

export const careerEntrySchema = z
  .object({
    clubName: z
      .string({ error: "Le nom du club est requis" })
      .trim()
      .min(1, "Le nom du club est requis")
      .max(
        MAX_CLUB_NAME_LENGTH,
        `Le nom du club ne doit pas dépasser ${String(MAX_CLUB_NAME_LENGTH)} caractères`,
      )
      .refine(
        (value) => !/\p{Cc}/u.test(value),
        "Le nom du club contient des caractères interdits",
      ),
    startYear: z
      .number({ error: "L'année de début est requise" })
      .int("L'année de début est invalide")
      .min(MIN_CAREER_YEAR, `L'année de début ne peut pas précéder ${String(MIN_CAREER_YEAR)}`),
    /** Absente ou `null` : le club actuel. */
    endYear: z
      .number({ error: "L'année de fin est invalide" })
      .int("L'année de fin est invalide")
      .min(MIN_CAREER_YEAR, `L'année de fin ne peut pas précéder ${String(MIN_CAREER_YEAR)}`)
      .nullish()
      .transform((value) => value ?? null),
  })
  .refine((value) => value.startYear <= maxCareerYear(), {
    path: ["startYear"],
    error: "L'année de début est trop lointaine",
  })
  .refine((value) => value.endYear === null || value.endYear <= maxCareerYear(), {
    path: ["endYear"],
    error: "L'année de fin est trop lointaine",
  })
  .refine((value) => value.endYear === null || value.endYear >= value.startYear, {
    path: ["endYear"],
    error: "L'année de fin ne peut pas précéder l'année de début",
  });

export type CareerEntryInput = z.infer<typeof careerEntrySchema>;

export const careerEntryParamsSchema = z.object({
  id: z.uuid({ error: "Identifiant d'entrée invalide" }),
});
