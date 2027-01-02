import type { ProfileRole } from "@/domain/roles";

/** Carte d'un profil dans la liste vue club (`GET /profiles`). */
export interface PublicProfileCard {
  slug: string;
  /** Prénom seul : le nom de famille n'est jamais exposé. */
  firstName: string;
  role: ProfileRole;
  age: number;
  positions: string[];
  city: string | null;
  /** Depuis la commune du club qui consulte ; `null` sans club ou sans commune. */
  distanceKm: number | null;
  /** Du plus haut niveau au plus bas. */
  soughtLevels: string[];
  isAvailable: boolean;
  /** `null` tant que le téléversement de photo n'existe pas. */
  photoUrl: string | null;
}

export interface PublicProfileList {
  profiles: PublicProfileCard[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

/** Une chaîne vide signifie « tous les types » ; `availableOnly` à faux : pas de filtre. */
export interface ProfileListParams {
  page: number;
  role: ProfileRole | "";
  availableOnly: boolean;
}
