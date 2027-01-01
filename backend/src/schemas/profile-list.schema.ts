import { z } from "zod";

import { PROFILE_ROLES } from "../domain/roles.js";

/** Taille de page maximale : le client ne peut pas la contourner. */
const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 12;

export const listPublicProfilesQuerySchema = z.object({
  page: z.coerce
    .number({ error: "Page invalide" })
    .int("Page invalide")
    .min(1, "Page invalide")
    .max(1000, "Page invalide")
    .default(1),
  pageSize: z.coerce
    .number({ error: "Taille de page invalide" })
    .int("Taille de page invalide")
    .min(1, "Taille de page invalide")
    .max(MAX_PAGE_SIZE, `La taille de page est limitée à ${String(MAX_PAGE_SIZE)}`)
    .default(DEFAULT_PAGE_SIZE),
  role: z.enum(PROFILE_ROLES, { error: "Type de profil invalide" }).optional(),
  /** Seule la valeur `true` existe : « disponibles uniquement ». Sans le paramètre, tous les profils. */
  available: z.literal("true", { error: "Disponibilité invalide" }).optional(),
});

export type ListPublicProfilesQuery = z.infer<typeof listPublicProfilesQuerySchema>;
