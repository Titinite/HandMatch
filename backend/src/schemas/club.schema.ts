import { z } from "zod";

import { CLUB_GENDER_CODES, CLUB_LEVEL_CODES } from "../domain/club-levels.js";
import { emailSchema, passwordSchema } from "./auth.schema.js";

/** 7 chiffres selon la maquette : à confirmer avec l'annuaire fédéral. */
const FFHB_NUMBER_PATTERN = /^\d{7}$/;

export const clubNameSchema = z
  .string({ error: "Nom du club requis" })
  .trim()
  .min(2, "Le nom du club est trop court")
  .max(100, "Le nom du club est trop long");

export const clubCitySchema = z
  .string({ error: "Ville requise" })
  .trim()
  .min(2, "La ville est trop courte")
  .max(100, "La ville est trop longue");

export const ffhbNumberSchema = z
  .string({ error: "Numéro FFHB requis" })
  .trim()
  .regex(FFHB_NUMBER_PATTERN, "Le numéro FFHB doit contenir 7 chiffres");

const teamSchema = z.object({
  level: z.enum(CLUB_LEVEL_CODES, { error: "Niveau d'équipe invalide" }),
  gender: z.enum(CLUB_GENDER_CODES, { error: "Genre d'équipe invalide" }),
});

export const registerClubSchema = z.object({
  name: clubNameSchema,
  city: clubCitySchema,
  ffhbNumber: ffhbNumberSchema,
  teams: z
    .array(teamSchema, { error: "Au moins une équipe est requise" })
    .min(1, "Au moins une équipe est requise")
    .max(CLUB_LEVEL_CODES.length * CLUB_GENDER_CODES.length, "Trop d'équipes")
    .refine(
      (teams) => new Set(teams.map((team) => `${team.level}:${team.gender}`)).size === teams.length,
      "Une équipe ne peut être proposée qu'une fois",
    ),
  email: emailSchema,
  password: passwordSchema,
});

const foundedOnSchema = z.iso
  .date({ error: "Date de création invalide (AAAA-MM-JJ)" })
  .refine(
    (value) => value <= new Date().toISOString().slice(0, 10),
    "La date de création ne peut pas être dans le futur",
  );

/** Modification partielle du profil : les champs inconnus (id, statut…) sont ignorés. */
export const updateClubSchema = z
  .object({
    name: clubNameSchema.optional(),
    city: clubCitySchema.optional(),
    ffhbNumber: ffhbNumberSchema.optional(),
    foundedOn: foundedOnSchema.nullable().optional(),
    contactEmail: emailSchema.optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: "Aucune modification fournie",
  });

export type RegisterClubInput = z.infer<typeof registerClubSchema>;
export type UpdateClubInput = z.infer<typeof updateClubSchema>;
