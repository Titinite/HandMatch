/** Miroir du backend (`backend/src/domain/profile-staff.ts`) : le serveur reste la source de vérité. */
export const OTHER_FUNCTION = "autre";
export const OTHER_FUNCTION_LABEL_MAX = 60;
export const QUALIFICATIONS_MAX = 10;
const QUALIFICATION_TITLE_MAX = 100;
const QUALIFICATION_MIN_YEAR = 1950;

interface Option {
  value: string;
  label: string;
}

export const STAFF_FUNCTION_OPTIONS: Option[] = [
  { value: "entraineur_principal", label: "Entraîneur principal" },
  { value: "entraineur_adjoint", label: "Entraîneur adjoint" },
  { value: "entraineur_gardiens", label: "Entraîneur des gardiens" },
  { value: "preparateur_physique", label: "Préparateur physique" },
  { value: "arbitre", label: "Arbitre" },
  { value: "dirigeant", label: "Dirigeant ou membre du bureau" },
  { value: "table_de_marque", label: "Table de marque" },
  { value: "soigneur", label: "Soigneur ou kiné" },
  { value: "accompagnateur", label: "Accompagnateur" },
  { value: OTHER_FUNCTION, label: "Autre" },
];

export const AGE_CATEGORY_OPTIONS: Option[] = [
  { value: "baby_hand", label: "Baby hand" },
  { value: "u9", label: "U9" },
  { value: "u11", label: "U11" },
  { value: "u13", label: "U13" },
  { value: "u15", label: "U15" },
  { value: "u18", label: "U18" },
  { value: "seniors", label: "Séniors" },
];

export const AVAILABILITY_SLOT_OPTIONS: Option[] = [
  { value: "soirs_semaine", label: "Soirs de semaine" },
  { value: "mercredi", label: "Mercredi" },
  { value: "weekend", label: "Week-end" },
];

/** Libellés des valeurs choisies, dans l'ordre de la liste (le serveur les renvoie par ordre alphabétique). */
export function labelsOf(options: Option[], values: readonly string[]): string[] {
  return options.filter((option) => values.includes(option.value)).map((option) => option.label);
}

/** « Autre » est remplacé par le libellé saisi : « Autre : Délégué de match ». */
export function formatFunctions(functions: readonly string[], otherLabel: string | null): string[] {
  return STAFF_FUNCTION_OPTIONS.filter((option) => functions.includes(option.value)).map(
    (option) =>
      option.value === OTHER_FUNCTION && otherLabel !== null
        ? `Autre : ${otherLabel}`
        : option.label,
  );
}

/** Diplôme ou qualification déclaré (non vérifié). */
export interface Qualification {
  title: string;
  year: number | null;
}

/** Ligne du formulaire : l'année est saisie en texte. */
export interface QualificationRow {
  title: string;
  year: string;
}

export function toQualificationRows(qualifications: readonly Qualification[]): QualificationRow[] {
  return qualifications.map(({ title, year }) => ({
    title,
    year: year === null ? "" : String(year),
  }));
}

/** Ignore les lignes vides ; renvoie la première erreur trouvée (le serveur reste la source de vérité). */
export function parseQualificationRows(
  rows: readonly QualificationRow[],
  currentYear = new Date().getFullYear(),
): { qualifications: Qualification[]; error: string | null } {
  const qualifications: Qualification[] = [];
  for (const row of rows) {
    const title = row.title.trim();
    const year = row.year.trim();
    if (title === "" && year === "") {
      continue;
    }
    if (title === "") {
      return { qualifications, error: "Renseignez l'intitulé de chaque qualification" };
    }
    if (title.length > QUALIFICATION_TITLE_MAX) {
      return {
        qualifications,
        error: `L'intitulé ne doit pas dépasser ${String(QUALIFICATION_TITLE_MAX)} caractères`,
      };
    }
    if (
      year !== "" &&
      (!/^\d{4}$/.test(year) || Number(year) < QUALIFICATION_MIN_YEAR || Number(year) > currentYear)
    ) {
      return {
        qualifications,
        error: `L'année doit être comprise entre ${String(QUALIFICATION_MIN_YEAR)} et ${String(currentYear)}`,
      };
    }
    qualifications.push({ title, year: year === "" ? null : Number(year) });
  }
  if (qualifications.length > QUALIFICATIONS_MAX) {
    return {
      qualifications,
      error: `${String(QUALIFICATIONS_MAX)} qualifications au maximum`,
    };
  }
  return { qualifications, error: null };
}

const COMPLETION_LABELS: Record<string, string> = {
  phone: "Téléphone",
  commune: "Ville",
  about: "À propos",
  soughtLevels: "Niveau(x) recherché(s)",
  positions: "Poste(s)",
  functions: "Fonction(s)",
  ageCategories: "Catégories encadrées",
  availabilitySlots: "Disponibilités",
  qualifications: "Qualifications",
};

/** Libellé d'un champ manquant ; le code lui-même s'il est inconnu du frontend. */
export function completionLabel(key: string): string {
  return COMPLETION_LABELS[key] ?? key;
}
