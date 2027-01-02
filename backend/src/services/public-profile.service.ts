import { getAgeStatus } from "../domain/age.js";
import type { ClubLevel } from "../domain/club-levels.js";
import { roundDistanceKm } from "../domain/geo.js";
import { maskFrenchMobile } from "../domain/phone.js";
import type { ProfileGender } from "../domain/profile-gender.js";
import type { PositionCode } from "../domain/profile-positions.js";
import type { ProfileRole, Role } from "../domain/roles.js";
import { PROFILE_ROLES } from "../domain/roles.js";
import { listCareerEntries } from "../repositories/career.repository.js";
import { findPublicProfileBySlug } from "../repositories/public-profile.repository.js";
import type { StaffFields } from "../repositories/profile-staff-fields.js";
import { AppError } from "../utils/app-error.js";
import { assertVerifiedClub } from "./club-access.service.js";

export interface PublicProfile extends StaffFields {
  slug: string;
  firstName: string;
  role: ProfileRole;
  /** Visible des clubs vérifiés, des administrateurs et du propriétaire ; absent des listes. */
  gender: ProfileGender;
  age: number;
  dateOfBirth: string;
  city: string | null;
  /** Depuis la commune du club qui consulte, arrondie au km ; `null` sans club. */
  distanceKm: number | null;
  mobilityKm: number;
  positions: PositionCode[];
  soughtLevels: ClubLevel[];
  isAvailable: boolean;
  about: string | null;
  /** Le téléversement de photo n'existe pas encore : toujours `null`. */
  photoUrl: string | null;
  /** « 06 •• •• •• 42 » : le numéro complet ne sort jamais. */
  phoneMasked: string | null;
  career: { clubName: string; startYear: number; endYear: number | null }[];
}

function forbidden(): AppError {
  return new AppError(403, "FORBIDDEN", "Accès refusé");
}

/** Même erreur pour un profil inconnu, inactif ou mineur : elle ne révèle pas son existence. */
function notFound(): AppError {
  return new AppError(404, "PROFILE_NOT_FOUND", "Profil introuvable");
}

function isProfileRole(role: Role): role is ProfileRole {
  return PROFILE_ROLES.some((profileRole) => profileRole === role);
}

/**
 * Fiche d'un profil majeur et actif. Accès : club vérifié, administrateur, ou propriétaire du
 * profil. Un joueur, entraîneur ou bénévole qui demande le profil d'un autre reçoit le même 403
 * que ce profil existe ou non. Les profils mineurs ne sont pas exposés (404).
 */
export async function getPublicProfile(
  slug: string,
  viewer: { userId: string; role: Role },
): Promise<PublicProfile> {
  if (viewer.role === "club") {
    await assertVerifiedClub(viewer.userId);
  } else if (viewer.role !== "admin" && !isProfileRole(viewer.role)) {
    throw forbidden();
  }

  const record = await findPublicProfileBySlug(slug, viewer.userId);

  if (isProfileRole(viewer.role) && record?.userId !== viewer.userId) {
    throw forbidden();
  }
  if (record?.status !== "actif") {
    throw notFound();
  }
  const { age, isMinor } = getAgeStatus(record.dateOfBirth);
  if (isMinor) {
    throw notFound();
  }

  const career = (await listCareerEntries(record.userId)) ?? [];
  return {
    slug: record.slug,
    firstName: record.firstName,
    role: record.role,
    gender: record.gender,
    age,
    dateOfBirth: record.dateOfBirth,
    city: record.city,
    distanceKm: record.distanceKm === null ? null : roundDistanceKm(record.distanceKm),
    mobilityKm: record.mobilityKm,
    positions: record.positions,
    soughtLevels: record.soughtLevels,
    isAvailable: record.isAvailable,
    about: record.about,
    photoUrl: null,
    phoneMasked: record.phone === null ? null : maskFrenchMobile(record.phone),
    career: career.map(({ clubName, startYear, endYear }) => ({ clubName, startYear, endYear })),
    otherFunctionLabel: record.otherFunctionLabel,
    functions: record.functions,
    ageCategories: record.ageCategories,
    availabilitySlots: record.availabilitySlots,
    qualifications: record.qualifications,
  };
}
