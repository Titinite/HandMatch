import { randomBytes } from "node:crypto";

import { normalizeSearchText } from "./communes.js";

const MAX_NAME_PART_LENGTH = 30;
const FALLBACK_NAME_PART = "profil";

/**
 * Identifiant public d'un profil : prénom normalisé et suffixe aléatoire (« karim-4f2a9c »).
 * Le nom de famille n'entre jamais dans l'URL ; le suffixe évite les homonymes.
 */
export function buildProfileSlug(
  firstName: string,
  suffix = randomBytes(3).toString("hex"),
): string {
  const namePart = normalizeSearchText(firstName)
    .replace(/ /g, "-")
    .slice(0, MAX_NAME_PART_LENGTH)
    .replace(/-+$/, "");
  return `${namePart === "" ? FALLBACK_NAME_PART : namePart}-${suffix}`;
}
