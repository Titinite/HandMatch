/** Miroir du backend (`backend/src/domain/club-levels.ts`) : le serveur reste la source de vérité. */
export const CLUB_LEVEL_OPTIONS: { value: string; label: string }[] = [
  { value: "nationale_1", label: "Nationale 1" },
  { value: "nationale_2", label: "Nationale 2" },
  { value: "nationale_3", label: "Nationale 3" },
  { value: "prenationale", label: "Prénationale" },
  { value: "regionale_1", label: "Régionale 1" },
  { value: "regionale_2", label: "Régionale 2" },
  { value: "departementale", label: "Départementale" },
  { value: "u18", label: "U18" },
  { value: "u15", label: "U15" },
  { value: "u13", label: "U13" },
  { value: "u11", label: "U11" },
  { value: "loisir", label: "Loisir" },
];

export const CLUB_GENDER_OPTIONS: { value: string; label: string }[] = [
  { value: "masculin", label: "Masculine" },
  { value: "feminin", label: "Féminine" },
  { value: "mixte", label: "Mixte" },
];

/** 7 chiffres selon la maquette : à confirmer avec l'annuaire fédéral. */
export const FFHB_NUMBER_PATTERN = /^\d{7}$/;

/** Libellé d'un niveau ; le code lui-même s'il est inconnu du frontend. */
export function clubLevelLabel(value: string): string {
  return CLUB_LEVEL_OPTIONS.find((option) => option.value === value)?.label ?? value;
}
