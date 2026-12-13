export const VERIFICATION_STATUSES = ["en_attente", "verifie", "refuse", "suspendu"] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/** Seuls les clubs vérifiés apparaissent dans les listes et les fiches publiques. */
export function isPubliclyVisible(status: VerificationStatus): boolean {
  return status === "verifie";
}

/** Seuls les clubs vérifiés peuvent publier des offres et agir comme un club actif. */
export function canPublishOffers(status: VerificationStatus): status is "verifie" {
  return status === "verifie";
}

export const CLUB_NOT_VERIFIED_MESSAGES: Record<Exclude<VerificationStatus, "verifie">, string> = {
  en_attente:
    "Votre club est en cours de vérification : cette action sera disponible une fois votre numéro FFHB validé.",
  refuse:
    "La vérification de votre club a été refusée : contactez HandMatch pour corriger votre numéro ou contester la décision.",
  suspendu: "Votre club est suspendu : cette action n'est pas disponible.",
};
