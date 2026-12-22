/** Entrée de carrière renvoyée par `GET /profiles/me/career`. */
export interface CareerEntry {
  id: string;
  clubName: string;
  startYear: number;
  /** `null` : le club actuel. */
  endYear: number | null;
}

export interface CareerEntryInput {
  clubName: string;
  startYear: number;
  endYear: number | null;
}
