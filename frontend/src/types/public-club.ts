/** Fiche publique d'un club vérifié (`GET /clubs/:slug`). */
export interface PublicClub {
  slug: string;
  name: string;
  city: string;
  /** Déduite de la commune ; `null` si inconnue. */
  region: string | null;
  /** Date de création du club (AAAA-MM-JJ). */
  foundedOn: string | null;
  ffhbNumber: string;
  /** `null` tant que le téléversement du logo n'existe pas. */
  logoUrl: string | null;
  teams: { name: string; level: string; gender: string }[];
  stats: {
    teamCount: number;
    levelCount: number;
    /** `null` sans date de création. */
    yearsOfExistence: number | null;
    activeOffers: number;
    members: number;
  };
}
