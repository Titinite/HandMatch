import { hash } from "@node-rs/argon2";

import { assertDevelopment, connectFromEnv, ensureUser, SEED_PASSWORD } from "./seed-shared.js";

const ROLES = ["club", "joueur", "entraineur", "benevole", "parent", "admin"] as const;

async function main(): Promise<void> {
  assertDevelopment();
  const client = await connectFromEnv();

  try {
    // Argon2id est l'algorithme par défaut de @node-rs/argon2.
    const passwordHash = await hash(SEED_PASSWORD);

    for (const role of ROLES) {
      await ensureUser(client, `${role}@handmatch.test`, passwordHash, role);
    }

    console.log(`Seed terminé : ${ROLES.length} comptes (mot de passe : ${SEED_PASSWORD}).`);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
