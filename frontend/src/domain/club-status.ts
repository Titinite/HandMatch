import type { VerificationStatus } from "@/types/club";

export interface StatusContent {
  title: string;
  text: string;
  tone: "ok" | "warn" | "refuse";
}

/** Messages affichés au club selon le statut de vérification (miroir des règles de l'ADR-0018). */
export const STATUS_CONTENT: Record<VerificationStatus, StatusContent> = {
  en_attente: {
    title: "Votre club est en cours de vérification",
    text: "Nous vérifions votre numéro d'affiliation FFHB. Réponse attendue sous 48 h. En attendant, votre club n'est pas visible des autres utilisateurs et vous ne pouvez pas encore publier d'offre.",
    tone: "warn",
  },
  verifie: {
    title: "Votre club est vérifié",
    text: "Votre club est visible sur HandMatch et vous pouvez publier des offres de recrutement.",
    tone: "ok",
  },
  refuse: {
    title: "La vérification de votre club a été refusée",
    text: "Votre club n'est pas visible et vous ne pouvez pas publier d'offre. Contactez HandMatch pour corriger votre numéro FFHB ou contester la décision.",
    tone: "refuse",
  },
  suspendu: {
    title: "Votre club est suspendu",
    text: "Votre club n'est plus visible et ses offres sont retirées. Contactez HandMatch pour en savoir plus.",
    tone: "refuse",
  },
};
