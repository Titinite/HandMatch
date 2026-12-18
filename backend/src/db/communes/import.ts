import { connectFromEnv } from "../seeds/shared.js";
import { parseCommunes } from "./parse.js";

// API Géo (DINUM) : données ouvertes issues de l'INSEE et d'OpenStreetMap (voir docs/database.md).
const SOURCE_URL =
  "https://geo.api.gouv.fr/communes?fields=nom,code,codesPostaux,centre,population&format=json&geometry=centre";
/** La France compte environ 35 000 communes : en dessous, le téléchargement est tronqué. */
const MIN_EXPECTED_COMMUNES = 30_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;

async function download(): Promise<unknown> {
  const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Téléchargement impossible : HTTP ${String(response.status)}`);
  }
  return response.json();
}

async function main(): Promise<void> {
  console.log("Téléchargement des communes...");
  const { communes, ignored } = parseCommunes(await download());
  if (communes.length < MIN_EXPECTED_COMMUNES) {
    throw new Error(
      `Seulement ${String(communes.length)} communes valides : import annulé (minimum ${String(MIN_EXPECTED_COMMUNES)}).`,
    );
  }

  const client = await connectFromEnv();
  try {
    await client.query("BEGIN");

    // Rejouable : mise à jour par code INSEE, et seulement des lignes réellement modifiées.
    const upsert = await client.query<{ inserted: boolean }>(
      `INSERT INTO communes (insee_code, name, search_name, latitude, longitude, population)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::float8[], $5::float8[], $6::int[])
       ON CONFLICT (insee_code) DO UPDATE SET
         name = EXCLUDED.name,
         search_name = EXCLUDED.search_name,
         latitude = EXCLUDED.latitude,
         longitude = EXCLUDED.longitude,
         population = EXCLUDED.population
       WHERE (communes.name, communes.search_name, communes.latitude, communes.longitude, communes.population)
         IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.search_name, EXCLUDED.latitude, EXCLUDED.longitude, EXCLUDED.population)
       RETURNING (xmax = 0) AS inserted`,
      [
        communes.map((c) => c.inseeCode),
        communes.map((c) => c.name),
        communes.map((c) => c.searchName),
        communes.map((c) => c.latitude),
        communes.map((c) => c.longitude),
        communes.map((c) => c.population),
      ],
    );

    // Les codes postaux sont rechargés en entier : la source fait foi.
    const postalPairs = communes.flatMap((c) =>
      c.postalCodes.map((postalCode) => [c.inseeCode, postalCode] as const),
    );
    await client.query("DELETE FROM commune_postal_codes");
    await client.query(
      `INSERT INTO commune_postal_codes (commune_id, postal_code)
       SELECT c.id, p.postal_code
       FROM unnest($1::text[], $2::text[]) AS p(insee_code, postal_code)
       JOIN communes c ON c.insee_code = p.insee_code`,
      [
        postalPairs.map(([inseeCode]) => inseeCode),
        postalPairs.map(([, postalCode]) => postalCode),
      ],
    );

    await client.query("COMMIT");

    const added = upsert.rows.filter((row) => row.inserted).length;
    const updated = upsert.rowCount === null ? 0 : upsert.rowCount - added;
    console.log(
      `Import terminé : ${String(communes.length)} communes lues (${String(ignored)} ignorées), ` +
        `${String(added)} ajoutée(s), ${String(updated)} mise(s) à jour, ` +
        `${String(postalPairs.length)} codes postaux.`,
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
