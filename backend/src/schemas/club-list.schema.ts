import { z } from "zod";

/** Taille de page maximale : le client ne peut pas la contourner. */
const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 12;

export const listPublicClubsQuerySchema = z.object({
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
  name: z
    .string({ error: "Recherche invalide" })
    .trim()
    .max(60, "La recherche est trop longue")
    .optional(),
  city: z.string({ error: "Ville invalide" }).trim().max(60, "La ville est trop longue").optional(),
});

export type ListPublicClubsQuery = z.infer<typeof listPublicClubsQuerySchema>;
