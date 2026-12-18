export const LEGAL_DOCUMENTS = ["cgu", "privacy"] as const;

export type LegalDocument = (typeof LEGAL_DOCUMENTS)[number];

/**
 * Versions en vigueur des documents acceptés à l'inscription, enregistrées avec chaque
 * acceptation. Alignées sur les brouillons de travail (v0.1) : à changer à la publication
 * des textes (pages légales, HM-140).
 */
export const CURRENT_LEGAL_VERSIONS: Record<LegalDocument, string> = {
  cgu: "0.1",
  privacy: "0.1",
};
