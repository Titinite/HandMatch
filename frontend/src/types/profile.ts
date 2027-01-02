import type { ProfileGender } from "@/domain/profile";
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
}
