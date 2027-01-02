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

/** Libellé d'un poste ; le code lui-même s'il est inconnu du frontend. */
export function positionLabel(value: string): string {
  return POSITION_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

/** « Bordeaux (12 km) » : la distance part de la commune du club qui consulte. */
export function formatPlace(city: string | null, distanceKm: number | null): string {
  if (city === null) {
    return "Non renseignée";
  }
  if (distanceKm === null) {
    return city;
  }
  return distanceKm < 1 ? `${city} (moins d'1 km)` : `${city} (${String(distanceKm)} km)`;
}

export function formatMobility(km: number): string {
  return km === 0 ? "Pas de déplacement" : `Jusqu'à ${String(km)} km`;
}

/** « 1998-03-12 » devient « 12 mars 1998 ». */
export function formatBirthDate(isoDate: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export type ProfileGender = "masculin" | "feminin" | "non_precise";

/** Miroir du backend (`backend/src/domain/profile-gender.ts`) : le serveur reste la source de vérité. */
export const PROFILE_GENDER_OPTIONS: { value: ProfileGender; label: string }[] = [
  { value: "masculin", label: "Masculin" },
  { value: "feminin", label: "Féminin" },
  { value: "non_precise", label: "Sans précision" },
];

export function isProfileGender(value: string): value is ProfileGender {
  return PROFILE_GENDER_OPTIONS.some((option) => option.value === value);
}

export function genderLabel(value: ProfileGender): string {
  return PROFILE_GENDER_OPTIONS.find((option) => option.value === value)?.label ?? value;
}
