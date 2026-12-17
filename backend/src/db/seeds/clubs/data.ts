import type { ClubGender, ClubLevel } from "../../../domain/club-levels.js";
import type { VerificationStatus } from "../../../domain/club-status.js";

/** Les numéros FFHB de test commencent par 999 : ils ne correspondent à aucun vrai club. */
export const FAKE_FFHB_PREFIX = "999";

type SeedTeam = readonly [ClubLevel, ClubGender];

export interface SeedClub {
  email: string;
  name: string;
  city: string;
  ffhbNumber: string;
  foundedOn: string;
  status: VerificationStatus;
  /** Ancienneté de la demande de vérification, en heures. */
  requestedHoursAgo: number;
  /** Motif, obligatoire pour un club refusé ou suspendu. */
  note?: string;
  teams: readonly SeedTeam[];
}

/** Clubs fictifs autour de Bordeaux, dans tous les états de vérification. */
export const SEED_CLUBS: readonly SeedClub[] = [
  {
    email: "club@handmatch.test",
    name: "Handball Club Garonne",
    city: "Bordeaux",
    ffhbNumber: "9990001",
    foundedOn: "1987-09-01",
    status: "verifie",
    requestedHoursAgo: 24 * 90,
    teams: [
      ["regionale_1", "masculin"],
      ["regionale_2", "feminin"],
      ["u18", "mixte"],
      ["loisir", "mixte"],
    ],
  },
  {
    email: "club-rive-droite@handmatch.test",
    name: "Union Handball Rive Droite",
    city: "Cenon",
    ffhbNumber: "9990002",
    foundedOn: "1995-06-15",
    status: "verifie",
    requestedHoursAgo: 24 * 75,
    teams: [
      ["prenationale", "feminin"],
      ["u15", "masculin"],
      ["u13", "mixte"],
    ],
  },
  {
    email: "club-merignac-sud@handmatch.test",
    name: "AS Handball Mérignac Sud",
    city: "Mérignac",
    ffhbNumber: "9990003",
    foundedOn: "2003-09-01",
    status: "verifie",
    requestedHoursAgo: 24 * 60,
    teams: [
      ["nationale_3", "masculin"],
      ["regionale_1", "feminin"],
      ["u18", "feminin"],
    ],
  },
  {
    email: "club-pessac-loisirs@handmatch.test",
    name: "Pessac Handball Loisirs",
    city: "Pessac",
    ffhbNumber: "9990004",
    foundedOn: "2011-01-10",
    status: "verifie",
    requestedHoursAgo: 24 * 45,
    teams: [
      ["loisir", "mixte"],
      ["departementale", "masculin"],
    ],
  },
  {
    email: "club-talence-etudiants@handmatch.test",
    name: "Talence Handball Étudiants",
    city: "Talence",
    ffhbNumber: "9990005",
    foundedOn: "2016-09-05",
    status: "verifie",
    requestedHoursAgo: 24 * 30,
    teams: [
      ["regionale_2", "masculin"],
      ["regionale_2", "feminin"],
      ["loisir", "mixte"],
    ],
  },
  {
    email: "club-begles-jeunesse@handmatch.test",
    name: "Bègles Jeunesse Handball",
    city: "Bègles",
    ffhbNumber: "9990006",
    foundedOn: "1979-03-20",
    status: "verifie",
    requestedHoursAgo: 24 * 20,
    teams: [
      ["u11", "mixte"],
      ["u13", "mixte"],
      ["u15", "feminin"],
      ["u15", "masculin"],
      ["u18", "masculin"],
    ],
  },
  {
    email: "club-le-bouscat@handmatch.test",
    name: "Handball Club Le Bouscat",
    city: "Le Bouscat",
    ffhbNumber: "9990007",
    foundedOn: "2019-09-01",
    status: "en_attente",
    // Entre 36 h et 48 h : « échéance proche » dans le back-office.
    requestedHoursAgo: 38,
    teams: [["departementale", "feminin"]],
  },
  {
    email: "club-gradignan@handmatch.test",
    name: "Gradignan Handball Association",
    city: "Gradignan",
    ffhbNumber: "9990008",
    foundedOn: "2008-09-01",
    status: "en_attente",
    // Plus de 48 h : « en retard » dans le back-office.
    requestedHoursAgo: 52,
    teams: [
      ["regionale_2", "masculin"],
      ["u18", "masculin"],
    ],
  },
  {
    email: "club-villenave@handmatch.test",
    name: "Villenave Handball Club",
    city: "Villenave-d'Ornon",
    ffhbNumber: "9990009",
    foundedOn: "2021-09-01",
    status: "refuse",
    requestedHoursAgo: 24 * 10,
    note: "Numéro FFHB introuvable à l'annuaire (donnée de test).",
    teams: [["u13", "mixte"]],
  },
  {
    email: "club-floirac@handmatch.test",
    name: "Floirac Handball Sportif",
    city: "Floirac",
    ffhbNumber: "9990010",
    foundedOn: "2000-09-01",
    status: "suspendu",
    requestedHoursAgo: 24 * 60,
    note: "Suspendu après signalement (donnée de test).",
    teams: [["departementale", "masculin"]],
  },
];
