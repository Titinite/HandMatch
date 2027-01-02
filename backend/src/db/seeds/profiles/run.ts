import { hash } from "@node-rs/argon2";
import type pg from "pg";

import { CURRENT_LEGAL_VERSIONS, LEGAL_DOCUMENTS } from "../../../domain/legal.js";
import { normalizeFrenchMobile } from "../../../domain/phone.js";
import { buildProfileSlug } from "../../../domain/profile-slug.js";
import {
  assertDevelopment,
  connectFromEnv,
  ensureUser,
  findCommune,
  SEED_PASSWORD,
} from "../shared.js";
import type { SeedProfile, SeedStaff } from "./data.js";
import { SEED_PROFILES } from "./data.js";

/** Suffixe stable (« 000001 ») : les URLs des profils de test sont les mêmes après chaque reset. */
function stableSuffix(index: number): string {
  return (index + 1).toString(16).padStart(6, "0");
}

/**
 * Crée le compte, le profil, ses postes, niveaux, carrière et acceptations légales.
 * Retourne `false` (rien n'est écrit) si le compte a déjà un profil.
 */
async function seedProfile(
  client: pg.Client,
  profile: SeedProfile,
  index: number,
  passwordHash: string,
): Promise<boolean> {
  const commune = profile.city === null ? null : await findCommune(client, profile.city);
  const phone = profile.phone === null ? null : normalizeFrenchMobile(profile.phone);

  await client.query("BEGIN");
  try {
    const userId = await ensureUser(client, profile.email, passwordHash, profile.role);
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO profiles (
         user_id, first_name, last_name, date_of_birth, phone, commune_id,
         mobility_km, about, is_available, gender, slug
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (user_id) DO NOTHING
       RETURNING id`,
      [
        userId,
        profile.firstName,
        profile.lastName,
        profile.dateOfBirth,
        phone,
        commune?.id ?? null,
        profile.mobilityKm,
        profile.about,
        profile.isAvailable,
        profile.gender,
        buildProfileSlug(profile.firstName, stableSuffix(index)),
      ],
    );
    const profileId = rows[0]?.id;
    if (!profileId) {
      await client.query("ROLLBACK");
      return false;
    }

    if (profile.positions.length > 0) {
      await client.query(
        "INSERT INTO profile_positions (profile_id, position) SELECT $1, unnest($2::text[])",
        [profileId, profile.positions],
      );
    }
    if (profile.soughtLevels.length > 0) {
      await client.query(
        "INSERT INTO profile_sought_levels (profile_id, level) SELECT $1, unnest($2::text[])",
        [profileId, profile.soughtLevels],
      );
    }
    for (const entry of profile.career) {
      await client.query(
        "INSERT INTO career_entries (profile_id, club_name, start_year, end_year) VALUES ($1, $2, $3, $4)",
        [profileId, entry.club, entry.from, entry.to],
      );
    }

    if (profile.staff) {
      await seedStaff(client, profileId, profile.staff);
    }

    // Comme à l'inscription réelle : pas de profil actif sans acceptation enregistrée.
    await client.query(
      `INSERT INTO legal_acceptances (user_id, document, version)
       SELECT $1, d.document, d.version
       FROM unnest($2::text[], $3::text[]) AS d(document, version)
       ON CONFLICT DO NOTHING`,
      [
        userId,
        LEGAL_DOCUMENTS,
        LEGAL_DOCUMENTS.map((document) => CURRENT_LEGAL_VERSIONS[document]),
      ],
    );

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}

/** Listes, libellé et qualifications d'un entraîneur ou d'un bénévole. */
async function seedStaff(client: pg.Client, profileId: string, staff: SeedStaff): Promise<void> {
  const lists = [
    { table: "profile_functions", column: "function_code", values: staff.functions },
    { table: "profile_age_categories", column: "category", values: staff.ageCategories },
    { table: "profile_availability_slots", column: "slot", values: staff.availabilitySlots },
  ] as const;
  for (const { table, column, values } of lists) {
    if (values.length > 0) {
      await client.query(
        `INSERT INTO ${table} (profile_id, ${column}) SELECT $1, unnest($2::text[])`,
        [profileId, values],
      );
    }
  }
  if (staff.otherFunctionLabel !== undefined) {
    await client.query("UPDATE profiles SET other_function_label = $2 WHERE id = $1", [
      profileId,
      staff.otherFunctionLabel,
    ]);
  }
  for (const qualification of staff.qualifications) {
    await client.query(
      "INSERT INTO profile_qualifications (profile_id, title, year) VALUES ($1, $2, $3)",
      [profileId, qualification.title, qualification.year],
    );
  }
}

async function main(): Promise<void> {
  assertDevelopment();
  const client = await connectFromEnv();

  try {
    const passwordHash = await hash(SEED_PASSWORD);

    let created = 0;
    for (const [index, profile] of SEED_PROFILES.entries()) {
      if (await seedProfile(client, profile, index, passwordHash)) {
        created += 1;
      }
    }

    console.log(
      `Seed des profils terminé : ${String(created)} créé(s), ${String(SEED_PROFILES.length - created)} déjà présent(s) (mot de passe : ${SEED_PASSWORD}).`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
