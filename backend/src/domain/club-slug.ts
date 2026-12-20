import { normalizeSearchText } from "./communes.js";

const MAX_PART_LENGTH = 40;
/** Nombre de tentatives avant d'abandonner si le slug est déjà pris. */
export const MAX_SLUG_ATTEMPTS = 5;

/** Segments déjà utilisés par l'API (`/clubs/me`, `/clubs/register`) : jamais un slug de club. */
const RESERVED_SLUGS = new Set(["me", "register", "levels"]);

function slugify(value: string): string {
  return normalizeSearchText(value).replace(/ /g, "-").slice(0, MAX_PART_LENGTH).replace(/-+$/, "");
}

/**
 * Identifiant de lecture d'un club. 1re tentative : le nom ; 2e : nom et ville ; ensuite un
 * numéro. Les homonymes de villes différentes se distinguent sans numéro.
 */
export function buildClubSlug(name: string, city: string, attempt = 1): string {
  const base = slugify(name) || "club";
  const root = RESERVED_SLUGS.has(base) ? `${base}-club` : base;
  if (attempt <= 1) {
    return root;
  }
  const withCity = `${root}-${slugify(city) || "ville"}`;
  return attempt === 2 ? withCity : `${withCity}-${String(attempt - 1)}`;
}
