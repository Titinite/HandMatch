import type {
  AgeCategory,
  AvailabilitySlot,
  Qualification,
  StaffFunction,
} from "../domain/profile-staff.js";

/** Champs des entraîneurs et bénévoles, vides pour un joueur. */
export interface StaffFields {
  otherFunctionLabel: string | null;
  functions: StaffFunction[];
  ageCategories: AgeCategory[];
  availabilitySlots: AvailabilitySlot[];
  /** Année décroissante (sans année en dernier), puis intitulé. */
  qualifications: Qualification[];
}

export interface StaffFieldsRow {
  other_function_label: string | null;
  functions: StaffFunction[];
  age_categories: AgeCategory[];
  availability_slots: AvailabilitySlot[];
  qualifications: Qualification[];
}

/** Colonnes à lire dans une requête sur `profiles p` ; à insérer dans le `SELECT`. */
export const STAFF_FIELDS_SQL = `p.other_function_label,
            COALESCE((SELECT array_agg(pf.function_code ORDER BY pf.function_code)
                      FROM profile_functions pf WHERE pf.profile_id = p.id), '{}') AS functions,
            COALESCE((SELECT array_agg(pc.category ORDER BY pc.category)
                      FROM profile_age_categories pc WHERE pc.profile_id = p.id), '{}') AS age_categories,
            COALESCE((SELECT array_agg(ps.slot ORDER BY ps.slot)
                      FROM profile_availability_slots ps WHERE ps.profile_id = p.id), '{}') AS availability_slots,
            COALESCE((SELECT json_agg(json_build_object('title', q.title, 'year', q.year)
                                      ORDER BY q.year DESC NULLS LAST, q.title)
                      FROM profile_qualifications q WHERE q.profile_id = p.id), '[]'::json) AS qualifications`;

export function toStaffFields(row: StaffFieldsRow): StaffFields {
  return {
    otherFunctionLabel: row.other_function_label,
    functions: row.functions,
    ageCategories: row.age_categories,
    availabilitySlots: row.availability_slots,
    qualifications: row.qualifications,
  };
}
