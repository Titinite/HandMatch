import { todayInParis } from "./age.js";

export const MIN_CAREER_YEAR = 1950;
export const MAX_CAREER_ENTRIES = 20;
export const MAX_CLUB_NAME_LENGTH = 100;

/** Dernière année acceptée : l'année en cours et la suivante (saison déjà signée). */
export function maxCareerYear(today: string = todayInParis()): number {
  return Number(today.slice(0, 4)) + 1;
}
