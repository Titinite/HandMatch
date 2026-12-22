import { CLUB_LEVEL_CODES } from "../domain/club-levels.js";
import type { ClubLevel } from "../domain/club-levels.js";
import { normalizeSearchText } from "../domain/communes.js";
import { findPublicClubs } from "../repositories/club-list.repository.js";
import type { ListPublicClubsQuery } from "../schemas/club-list.schema.js";

interface PublicClubCard {
  slug: string;
  name: string;
  city: string;
  /** Le téléversement du logo n'existe pas encore : toujours `null`. */
  logoUrl: string | null;
  /** Niveaux distincts, du plus haut au plus bas. */
  levels: ClubLevel[];
}

export interface PublicClubList {
  clubs: PublicClubCard[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

/** Saisie normalisée comme l'index de recherche ; une saisie vide ou sans lettre ne filtre pas. */
function toFilter(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  return normalizeSearchText(value) || null;
}

export async function listPublicClubs(query: ListPublicClubsQuery): Promise<PublicClubList> {
  const { items, total } = await findPublicClubs({
    name: toFilter(query.name),
    city: toFilter(query.city),
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    clubs: items.map((item) => ({
      slug: item.slug,
      name: item.name,
      city: item.city,
      logoUrl: null,
      levels: CLUB_LEVEL_CODES.filter((code) => item.levels.includes(code)),
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}
