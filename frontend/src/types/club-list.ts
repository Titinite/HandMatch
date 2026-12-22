/** Carte d'un club dans la liste publique (`GET /clubs`). */
export interface PublicClubCard {
  slug: string;
  name: string;
  city: string;
  /** `null` tant que le téléversement du logo n'existe pas. */
  logoUrl: string | null;
  /** Niveaux distincts, du plus haut au plus bas. */
  levels: string[];
}

export interface PublicClubList {
  clubs: PublicClubCard[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

/** Une chaîne vide signifie « pas de filtre ». */
export interface ClubListParams {
  page: number;
  name: string;
  city: string;
}
