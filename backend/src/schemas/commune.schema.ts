import { z } from "zod";

export const searchCommunesQuerySchema = z.object({
  q: z
    .string({ error: "La recherche est requise" })
    .trim()
    .min(2, "Saisis au moins 2 caractères")
    .max(60, "La recherche est trop longue"),
});
