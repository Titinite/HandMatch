/** Suggestion renvoyée par GET /communes : jamais de coordonnées. */
export interface CommuneSuggestion {
  id: string;
  name: string;
  postalCode: string | null;
  /** Texte d'affichage : « Bordeaux (33000) ». */
  label: string;
}
