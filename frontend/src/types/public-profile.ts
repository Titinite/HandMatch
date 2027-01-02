import type { ProfileGender } from "@/domain/profile";
import type { Qualification } from "@/domain/profile-staff";
import type { ProfileRole } from "@/domain/roles";

/** Fiche d'un profil majeur et actif vue par un club (`GET /profiles/:slug`). */
export interface PublicProfile {
  slug: string;
  /** Prénom seul : le nom de famille n'est jamais exposé. */
  firstName: string;
  role: ProfileRole;
  /** Montré aux clubs vérifiés, aux administrateurs et au propriétaire ; absent des listes. */
  gender: ProfileGender;
  age: number;
  /** AAAA-MM-JJ. */
  dateOfBirth: string;
  city: string | null;
  /** Depuis la commune du club qui consulte ; `null` sans club ou sans commune. */
  distanceKm: number | null;
  mobilityKm: number;
  positions: string[];
  soughtLevels: string[];
  isAvailable: boolean;
  about: string | null;
  /** `null` tant que le téléversement de photo n'existe pas. */
  photoUrl: string | null;
  /** « 06 •• •• •• 42 » : le numéro complet n'est jamais renvoyé. */
  phoneMasked: string | null;
  career: { clubName: string; startYear: number; endYear: number | null }[];
  /** Vides pour un joueur. */
  functions: string[];
  otherFunctionLabel: string | null;
  ageCategories: string[];
  availabilitySlots: string[];
  qualifications: Qualification[];
}
