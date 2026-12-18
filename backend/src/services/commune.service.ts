import { normalizeSearchText } from "../domain/communes.js";
import {
  searchCommunesByName,
  searchCommunesByPostalCode,
} from "../repositories/commune.repository.js";

const MAX_SUGGESTIONS = 10;

export interface CommuneSuggestion {
  id: string;
  name: string;
  postalCode: string | null;
  /** Texte d'affichage : « Bordeaux (33000) ». */
  label: string;
}

/** Suggestions pour l'autocomplétion : début de code postal si la saisie est numérique, sinon début de nom. */
export async function suggestCommunes(query: string): Promise<CommuneSuggestion[]> {
  const normalized = normalizeSearchText(query);
  if (normalized === "") {
    return [];
  }

  const digits = normalized.replace(/ /g, "");
  const matches = /^[0-9]+$/.test(digits)
    ? await searchCommunesByPostalCode(digits, MAX_SUGGESTIONS)
    : await searchCommunesByName(normalized, MAX_SUGGESTIONS);

  return matches.map((match) => ({
    ...match,
    label: match.postalCode ? `${match.name} (${match.postalCode})` : match.name,
  }));
}
