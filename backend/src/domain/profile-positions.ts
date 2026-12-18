/** Postes de handball proposés aux joueurs (même liste que la contrainte `profile_positions_position_check`). */
export const POSITION_CODES = [
  "gardien",
  "ailier_gauche",
  "ailier_droit",
  "arriere_gauche",
  "arriere_droit",
  "demi_centre",
  "pivot",
] as const;

export type PositionCode = (typeof POSITION_CODES)[number];
