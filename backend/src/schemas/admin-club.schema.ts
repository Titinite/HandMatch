import { z } from "zod";

import { VERIFICATION_DECISIONS } from "../domain/club-verification.js";

export const listClubsQuerySchema = z.object({
  status: z.enum(["en_attente", "refuse"], { error: "Statut invalide" }).default("en_attente"),
});

export const clubIdParamsSchema = z.object({
  id: z.uuid({ error: "Identifiant de club invalide" }),
});

export const decisionSchema = z
  .object({
    decision: z.enum(VERIFICATION_DECISIONS, { error: "Décision invalide" }),
    note: z.string().trim().max(1000, "Le motif est trop long").optional(),
  })
  .refine((value) => value.decision !== "refuse" || (value.note ?? "") !== "", {
    path: ["note"],
    error: "Le motif du refus est obligatoire",
  });

export type DecisionInput = z.infer<typeof decisionSchema>;
