/** Fonctions d'un entraîneur ou d'un bénévole (même liste que `profile_functions_function_code_check`). */
export const STAFF_FUNCTION_CODES = [
  "entraineur_principal",
  "entraineur_adjoint",
  "entraineur_gardiens",
  "preparateur_physique",
  "arbitre",
  "dirigeant",
  "table_de_marque",
  "soigneur",
  "accompagnateur",
  "autre",
] as const;

export type StaffFunction = (typeof STAFF_FUNCTION_CODES)[number];

/** Fonction qui demande un libellé libre. */
export const OTHER_FUNCTION = "autre" satisfies StaffFunction;

/** Catégories d'âge encadrées (même liste que `profile_age_categories_category_check`). */
export const AGE_CATEGORY_CODES = [
  "baby_hand",
  "u9",
  "u11",
  "u13",
  "u15",
  "u18",
  "seniors",
] as const;

export type AgeCategory = (typeof AGE_CATEGORY_CODES)[number];

/** Créneaux de disponibilité (même liste que `profile_availability_slots_slot_check`). */
export const AVAILABILITY_SLOT_CODES = ["soirs_semaine", "mercredi", "weekend"] as const;

export type AvailabilitySlot = (typeof AVAILABILITY_SLOT_CODES)[number];

export const OTHER_FUNCTION_LABEL_MAX = 60;
export const QUALIFICATIONS_MAX = 10;
export const QUALIFICATION_TITLE_MAX = 100;
export const QUALIFICATION_MIN_YEAR = 1950;

/** Diplôme ou qualification déclaré (non vérifié). */
export interface Qualification {
  title: string;
  year: number | null;
}
