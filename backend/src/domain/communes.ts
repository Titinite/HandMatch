/**
 * Normalise un texte pour la recherche : minuscules, sans accents, ponctuation remplacée par
 * des espaces. Appliquée à l'import (`search_name`) et à la saisie, pour qu'elles se rejoignent.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
