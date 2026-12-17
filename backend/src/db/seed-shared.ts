import pg from "pg";

// Mot de passe de développement uniquement : ne jamais utiliser en production.
export const SEED_PASSWORD = "HandMatch-dev-1";
export const ADMIN_SEED_EMAIL = "admin@handmatch.test";

/** Les seeds créent des comptes à mot de passe connu : interdits en production. */
export function assertDevelopment(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Le seed de développement est interdit en production.");
  }
}

export async function connectFromEnv(): Promise<pg.Client> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("La variable DATABASE_URL est requise.");
  }
  const client = new pg.Client({ connectionString });
  await client.connect();
  return client;
}

/** Crée le compte s'il n'existe pas (insensible à la casse) et renvoie son identifiant. */
export async function ensureUser(
  client: pg.Client,
  email: string,
  passwordHash: string,
  role: string,
): Promise<string> {
  await client.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING`,
    [email, passwordHash, role],
  );
  const { rows } = await client.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    email,
  ]);
  const id = rows[0]?.id;
  if (!id) {
    throw new Error(`Compte introuvable après création : ${email}`);
  }
  return id;
}
