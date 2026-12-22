import type { CareerEntry } from "@/types/career";

/** Miroir du backend (`backend/src/domain/career.ts`) : le serveur reste la source de vérité. */
export const MIN_CAREER_YEAR = 1950;
export const MAX_CAREER_ENTRIES = 20;
export const MAX_CLUB_NAME_LENGTH = 100;

/** Dernière année acceptée : l'année en cours et la suivante (saison déjà signée). */
export function maxCareerYear(now: Date = new Date()): number {
  return now.getFullYear() + 1;
}

/** « 2023 – 2026 », « 2026 – en cours », ou « 2024 » pour une seule année. */
export function formatCareerPeriod(entry: Pick<CareerEntry, "startYear" | "endYear">): string {
  if (entry.endYear === null) {
    return `${String(entry.startYear)} – en cours`;
  }
  if (entry.endYear === entry.startYear) {
    return String(entry.startYear);
  }
  return `${String(entry.startYear)} – ${String(entry.endYear)}`;
}
