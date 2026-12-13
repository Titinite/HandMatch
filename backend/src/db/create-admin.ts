import { hash } from "@node-rs/argon2";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import pg from "pg";
import { ZodError } from "zod";

import { emailSchema, passwordSchema } from "../schemas/auth.schema.js";

/** Pose une question au clavier ; `hidden` masque la saisie (mot de passe). */
async function ask(question: string, hidden = false): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      if (!muted) {
        process.stdout.write(chunk);
      }
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const answer = rl.question(question);
  muted = hidden;
  try {
    return await answer;
  } finally {
    rl.close();
    if (hidden) {
      process.stdout.write("\n");
    }
  }
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("La variable DATABASE_URL est requise.");
  }

  const emailArg = process.argv[2];
  const email = emailSchema.parse(emailArg ?? (await ask("Email de l'administrateur : ")));

  if (process.env.NODE_ENV === "production") {
    const answer = await ask(
      "Environnement de PRODUCTION. Créer cet administrateur ? (oui/non) : ",
    );
    if (answer.trim().toLowerCase() !== "oui") {
      console.log("Annulé.");
      return;
    }
  }

  const password = passwordSchema.parse(await ask("Mot de passe (12 caractères minimum) : ", true));
  const confirmation = await ask("Confirmer le mot de passe : ", true);
  if (password !== confirmation) {
    throw new Error("Les mots de passe ne correspondent pas.");
  }

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      `INSERT INTO users (email, password_hash, role)
       VALUES ($1, $2, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      [email, await hash(password)],
    );
    if (rowCount === 0) {
      throw new Error("Un compte existe déjà avec cet email.");
    }
    console.log(`Administrateur créé : ${email}`);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  if (error instanceof ZodError) {
    console.error(error.issues.map((issue) => issue.message).join("\n"));
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
  process.exit(1);
});
