import { normalizeSearchText } from "../domain/communes.js";
import type { CommuneRef } from "../repositories/commune.repository.js";
import {
  findCommuneById,
  searchCommunesByName,
  searchCommunesByPostalCode,
} from "../repositories/commune.repository.js";
import { AppError } from "../utils/app-error.js";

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

/** Commune du référentiel, ou une erreur de validation sur le champ `communeId`. */
export async function requireCommune(communeId: string): Promise<CommuneRef> {
  const commune = await findCommuneById(communeId);
  if (!commune) {
    throw new AppError(400, "VALIDATION_ERROR", "Les données envoyées sont invalides", [
      { field: "communeId", message: "Commune inconnue" },
    ]);
  }
  return commune;
}
