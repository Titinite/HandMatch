import { getAge } from "../domain/age.js";
import type { ClubGender, ClubLevel } from "../domain/club-levels.js";
import { isPubliclyVisible } from "../domain/club-status.js";
import { regionOfCommune } from "../domain/regions.js";
import { findClubBySlug } from "../repositories/public-club.repository.js";
import { AppError } from "../utils/app-error.js";

export interface PublicClub {
  slug: string;
  name: string;
  city: string;
  region: string | null;
  foundedOn: string | null;
  ffhbNumber: string;
  /** Le téléversement du logo n'existe pas encore : toujours `null`. */
  logoUrl: string | null;
  teams: { name: string; level: ClubLevel; gender: ClubGender }[];
  stats: {
    teamCount: number;
    levelCount: number;
    /** Années révolues depuis la création ; `null` sans date de création. */
    yearsOfExistence: number | null;
    /** À 0 tant que les offres ne sont pas livrées. */
    activeOffers: number;
    /** À 0 tant que l'effectif n'est pas livré. */
    members: number;
  };
}

/**
 * Fiche publique d'un club vérifié. Un club en attente, refusé, suspendu, supprimé ou inconnu
 * donne la même erreur 404 : la réponse ne révèle pas qu'il existe.
 */
export async function getPublicClub(slug: string): Promise<PublicClub> {
  const club = await findClubBySlug(slug);
  if (!club || !isPubliclyVisible(club.verificationStatus)) {
    throw new AppError(404, "CLUB_NOT_FOUND", "Club introuvable");
  }

  return {
    slug: club.slug,
    name: club.name,
    city: club.city,
    region: club.inseeCode === null ? null : regionOfCommune(club.inseeCode),
    foundedOn: club.foundedOn,
    ffhbNumber: club.ffhbNumber,
    logoUrl: null,
    teams: club.teams.map(({ name, level, gender }) => ({ name, level, gender })),
    stats: {
      teamCount: club.teams.length,
      levelCount: new Set(club.teams.map((team) => team.level)).size,
      yearsOfExistence: club.foundedOn === null ? null : Math.max(0, getAge(club.foundedOn)),
      activeOffers: 0,
      members: 0,
    },
  };
}
