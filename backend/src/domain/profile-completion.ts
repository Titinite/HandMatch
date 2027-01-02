import type { ProfileRole } from "./roles.js";

type CompletionKey =
  | "phone"
  | "commune"
  | "about"
  | "soughtLevels"
  | "positions"
  | "functions"
  | "ageCategories"
  | "availabilitySlots"
  | "qualifications";

interface CompletionInput {
  role: ProfileRole;
  phone: string | null;
  communeId: string | null;
  about: string | null;
  soughtLevels: readonly string[];
  positions: readonly string[];
  functions: readonly string[];
  ageCategories: readonly string[];
  availabilitySlots: readonly string[];
  qualifications: readonly unknown[];
}

const IS_FILLED: Record<CompletionKey, (profile: CompletionInput) => boolean> = {
  phone: (profile) => profile.phone !== null,
  commune: (profile) => profile.communeId !== null,
  about: (profile) => profile.about !== null && profile.about.trim() !== "",
  soughtLevels: (profile) => profile.soughtLevels.length > 0,
  positions: (profile) => profile.positions.length > 0,
  functions: (profile) => profile.functions.length > 0,
  ageCategories: (profile) => profile.ageCategories.length > 0,
  availabilitySlots: (profile) => profile.availabilitySlots.length > 0,
  qualifications: (profile) => profile.qualifications.length > 0,
};

const COMMON_KEYS: readonly CompletionKey[] = ["phone", "commune", "about", "soughtLevels"];

/** Champs attendus selon le rôle : les postes pour un joueur, les champs d'encadrement sinon. */
const KEYS_BY_ROLE: Record<ProfileRole, readonly CompletionKey[]> = {
  joueur: [...COMMON_KEYS, "positions"],
  entraineur: [...COMMON_KEYS, "functions", "ageCategories", "availabilitySlots", "qualifications"],
  // Un bénévole n'a pas forcément de diplôme : les qualifications ne comptent pas pour lui.
  benevole: [...COMMON_KEYS, "functions", "ageCategories", "availabilitySlots"],
};

/** Pourcentage de champs renseignés et liste des champs manquants (codes, libellés côté interface). */
export function computeCompletion(profile: CompletionInput): {
  percent: number;
  missing: CompletionKey[];
} {
  const keys = KEYS_BY_ROLE[profile.role];
  const missing = keys.filter((key) => !IS_FILLED[key](profile));
  return { percent: Math.round(((keys.length - missing.length) * 100) / keys.length), missing };
}
