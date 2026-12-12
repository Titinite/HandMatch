/** Niveaux d'équipe proposés à l'inscription d'un club. Liste de départ, à ajuster. */
export const CLUB_LEVEL_CODES = [
  "nationale_1",
  "nationale_2",
  "nationale_3",
  "prenationale",
  "regionale_1",
  "regionale_2",
  "departementale",
  "u18",
  "u15",
  "u13",
  "u11",
  "loisir",
] as const;

export type ClubLevel = (typeof CLUB_LEVEL_CODES)[number];

export const CLUB_LEVEL_LABELS: Record<ClubLevel, string> = {
  nationale_1: "Nationale 1",
  nationale_2: "Nationale 2",
  nationale_3: "Nationale 3",
  prenationale: "Prénationale",
  regionale_1: "Régionale 1",
  regionale_2: "Régionale 2",
  departementale: "Départementale",
  u18: "U18",
  u15: "U15",
  u13: "U13",
  u11: "U11",
  loisir: "Loisir",
};

export const CLUB_GENDER_CODES = ["masculin", "feminin", "mixte"] as const;

export type ClubGender = (typeof CLUB_GENDER_CODES)[number];

/** Accordés avec « équipe » : « Régionale 1 féminine ». */
export const CLUB_GENDER_LABELS: Record<ClubGender, string> = {
  masculin: "masculine",
  feminin: "féminine",
  mixte: "mixte",
};

/** Nom d'équipe déduit du niveau et du genre ; une équipe mixte porte le nom du niveau seul. */
export function buildTeamName(level: ClubLevel, gender: ClubGender): string {
  const base = CLUB_LEVEL_LABELS[level];
  return gender === "mixte" ? base : `${base} ${CLUB_GENDER_LABELS[gender]}`;
}
