import type { ProfileGender } from "@/domain/profile";
import type { Qualification } from "@/domain/profile-staff";
import type { ProfileRole } from "@/domain/roles";

/** Saisie de l'étape 1 de l'inscription. */
export interface ProfileRegistrationDraft {
  firstName: string;
  lastName: string;
  /** AAAA-MM-JJ */
  dateOfBirth: string;
  role: ProfileRole;
  gender: ProfileGender;
  email: string;
  password: string;
}

export interface ProfileRegistrationPayload extends ProfileRegistrationDraft {
  acceptedCgu: true;
  acceptedPrivacy: true;
}

/** Profil de l'utilisateur connecté, tel que renvoyé par `GET /profiles/me`. */
export interface OwnProfile {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  /** Calculé par le serveur : la date de naissance n'est jamais renvoyée. */
  age: number;
  role: ProfileRole;
  gender: ProfileGender;
  status: string;
  /** Format international (« +33612345678 »). */
  phone: string | null;
  communeId: string | null;
  /** Nom de la commune choisie. */
  city: string | null;
  mobilityKm: number;
  positions: string[];
  soughtLevels: string[];
  about: string | null;
  isAvailable: boolean;
  /** Vides pour un joueur. */
  functions: string[];
  /** Libellé de la fonction « autre ». */
  otherFunctionLabel: string | null;
  ageCategories: string[];
  availabilitySlots: string[];
  qualifications: Qualification[];
  /** Champs attendus pour le rôle : pourcentage renseigné et codes des champs manquants. */
  completion: { percent: number; missing: string[] };
}

/** Modification partielle : seuls les champs présents sont envoyés. */
export interface OwnProfilePatch {
  firstName?: string;
  lastName?: string;
  gender?: ProfileGender;
  /** `null` efface le numéro. */
  phone?: string | null;
  communeId?: string;
  mobilityKm?: number;
  positions?: string[];
  soughtLevels?: string[];
  /** `null` efface la présentation. */
  about?: string | null;
  isAvailable?: boolean;
  functions?: string[];
  /** `null` efface le libellé. */
  otherFunctionLabel?: string | null;
  ageCategories?: string[];
  availabilitySlots?: string[];
  qualifications?: Qualification[];
}
