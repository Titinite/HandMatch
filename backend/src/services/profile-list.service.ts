import { getAge, todayInParis } from "../domain/age.js";
import { CLUB_LEVEL_CODES } from "../domain/club-levels.js";
import type { ClubLevel } from "../domain/club-levels.js";
import { roundDistanceKm } from "../domain/geo.js";
import { POSITION_CODES } from "../domain/profile-positions.js";
import type { PositionCode } from "../domain/profile-positions.js";
import type { ProfileRole, Role } from "../domain/roles.js";
import { findPublicProfiles } from "../repositories/profile-list.repository.js";
import type { ListPublicProfilesQuery } from "../schemas/profile-list.schema.js";
import { AppError } from "../utils/app-error.js";
import { assertVerifiedClub } from "./club-access.service.js";

interface PublicProfileCard {
  slug: string;
  /** Prénom seul : le nom de famille n'est jamais exposé. */
  firstName: string;
  role: ProfileRole;
  age: number;
  positions: PositionCode[];
  city: string | null;
  /** Depuis la commune du club qui consulte, arrondie au km ; `null` sans club. */
  distanceKm: number | null;
  /** Du plus haut niveau au plus bas. */
  soughtLevels: ClubLevel[];
  isAvailable: boolean;
  /** Le téléversement de photo n'existe pas encore : toujours `null`. */
  photoUrl: string | null;
}

export interface PublicProfileList {
  profiles: PublicProfileCard[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

/**
 * Liste des profils actifs et majeurs, pour un club vérifié ou un administrateur : tout autre
 * compte reçoit 403. Les règles de visibilité sont celles de la fiche (ADR-0036).
 */
export async function listPublicProfiles(
  query: ListPublicProfilesQuery,
  viewer: { userId: string; role: Role },
): Promise<PublicProfileList> {
  if (viewer.role === "club") {
    await assertVerifiedClub(viewer.userId);
  } else if (viewer.role !== "admin") {
    throw new AppError(403, "FORBIDDEN", "Accès refusé");
  }

  const today = todayInParis();
  const { items, total } = await findPublicProfiles({
    role: query.role ?? null,
    onlyAvailable: query.available === "true",
    viewerUserId: viewer.userId,
    today,
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    profiles: items.map((item) => ({
      slug: item.slug,
      firstName: item.firstName,
      role: item.role,
      age: getAge(item.dateOfBirth, today),
      positions: POSITION_CODES.filter((code) => item.positions.includes(code)),
      city: item.city,
      distanceKm: item.distanceKm === null ? null : roundDistanceKm(item.distanceKm),
      soughtLevels: CLUB_LEVEL_CODES.filter((code) => item.soughtLevels.includes(code)),
      isAvailable: item.isAvailable,
      photoUrl: null,
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}
