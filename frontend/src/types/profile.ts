import type { ProfileRole } from "@/domain/roles";

/** Saisie de l'étape 1 de l'inscription. */
export interface ProfileRegistrationDraft {
  firstName: string;
  lastName: string;
  /** AAAA-MM-JJ */
  dateOfBirth: string;
  role: ProfileRole;
  email: string;
  password: string;
}

export interface ProfileRegistrationPayload extends ProfileRegistrationDraft {
  acceptedCgu: true;
  acceptedPrivacy: true;
}
