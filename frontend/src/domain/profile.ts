/** Miroir du backend (`backend/src/domain/profile-positions.ts`) : le serveur reste la source de vérité. */
export const POSITION_OPTIONS: { value: string; label: string }[] = [
  { value: "gardien", label: "Gardien" },
  { value: "ailier_gauche", label: "Ailier gauche" },
  { value: "ailier_droit", label: "Ailier droit" },
  { value: "arriere_gauche", label: "Arrière gauche" },
  { value: "arriere_droit", label: "Arrière droit" },
  { value: "demi_centre", label: "Demi-centre" },
  { value: "pivot", label: "Pivot" },
];

export const MOBILITY_MAX_KM = 200;
export const ABOUT_MAX_LENGTH = 2000;
