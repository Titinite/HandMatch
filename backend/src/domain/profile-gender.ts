/** Genre d'un profil (même liste que la contrainte `profiles_gender_check`). « Mixte » n'existe que pour les équipes. */
export const PROFILE_GENDER_CODES = ["masculin", "feminin", "non_precise"] as const;

export type ProfileGender = (typeof PROFILE_GENDER_CODES)[number];
