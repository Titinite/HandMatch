import { pool } from "../db/pool.js";

/** Exécute une requête : le pool par défaut, ou une transaction dans les tests. */
type Query = (sql: string, values: unknown[]) => Promise<{ rows: unknown[] }>;

const poolQuery: Query = (sql, values) => pool.query(sql, values);

export interface ClubListFilters {
  /** Texte déjà normalisé (a-z, 0-9, espaces) : aucun caractère spécial de LIKE. `null` sans filtre. */
  name: string | null;
  city: string | null;
  limit: number;
  offset: number;
}

export interface ClubListItem {
  slug: string;
  name: string;
  city: string;
  /** Niveaux distincts des équipes, dans un ordre non garanti. */
  levels: string[];
}

interface ListRow {
  slug: string;
  name: string;
  city: string;
  levels: string[];
}

/** Équivalent SQL de `normalizeSearchText` : minuscules, sans accents, ponctuation en espaces. */
function normalized(column: string): string {
  return `btrim(regexp_replace(lower(unaccent(${column})), '[^a-z0-9]+', ' ', 'g'))`;
}

/**
 * Clubs vérifiés et non supprimés, triés par nom, avec le nombre total de résultats.
 * Le nom contient la saisie ; la ville commence par la saisie.
 */
export async function findPublicClubs(
  filters: ClubListFilters,
  query: Query = poolQuery,
): Promise<{ items: ClubListItem[]; total: number }> {
  const conditions = ["c.verification_status = 'verifie'", "c.deleted_at IS NULL"];
  const values: unknown[] = [];

  if (filters.name !== null) {
    values.push(`%${filters.name}%`);
    conditions.push(`${normalized("c.name")} LIKE $${String(values.length)}`);
  }
  if (filters.city !== null) {
    values.push(`${filters.city}%`);
    conditions.push(`${normalized("c.city")} LIKE $${String(values.length)}`);
  }
  const where = conditions.join(" AND ");
  const limitIndex = values.length + 1;

  const [count, list] = await Promise.all([
    query(`SELECT count(*)::int AS total FROM clubs c WHERE ${where}`, values),
    query(
      `SELECT c.slug, c.name, c.city,
              COALESCE((SELECT array_agg(DISTINCT t.level) FROM club_teams t
                        WHERE t.club_id = c.id AND t.level IS NOT NULL), '{}') AS levels
       FROM clubs c
       WHERE ${where}
       ORDER BY ${normalized("c.name")}, c.id
       LIMIT $${String(limitIndex)} OFFSET $${String(limitIndex + 1)}`,
      [...values, filters.limit, filters.offset],
    ),
  ]);

  return {
    total: (count.rows as { total: number }[])[0]?.total ?? 0,
    items: (list.rows as ListRow[]).map((row) => ({
      slug: row.slug,
      name: row.name,
      city: row.city,
      levels: row.levels,
    })),
  };
}
