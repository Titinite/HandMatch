import type { PoolClient } from "pg";

import { pool } from "../db/pool.js";
import type { Role } from "../domain/roles.js";

export interface User {
  id: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  role: Role;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: Date;
}

type PublicUserRow = Omit<UserRow, "password_hash">;

function toUser(row: PublicUserRow): User {
  return { id: row.id, email: row.email, role: row.role, createdAt: row.created_at };
}

/** L'email est de type citext : la recherche ignore la casse. */
export async function findUserByEmail(email: string): Promise<UserWithPassword | null> {
  const { rows } = await pool.query<UserRow>(
    "SELECT id, email, password_hash, role, created_at FROM users WHERE email = $1",
    [email],
  );
  const row = rows[0];
  return row ? { ...toUser(row), passwordHash: row.password_hash } : null;
}

export async function findUserById(id: string): Promise<User | null> {
  const { rows } = await pool.query<PublicUserRow>(
    "SELECT id, email, role, created_at FROM users WHERE id = $1",
    [id],
  );
  const row = rows[0];
  return row ? toUser(row) : null;
}

/** Lève l'erreur PostgreSQL 23505 si l'email existe déjà. */
export async function createUser(input: CreateUserInput): Promise<User> {
  const { rows } = await pool.query<PublicUserRow>(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, $3)
     RETURNING id, email, role, created_at`,
    [input.email, input.passwordHash, input.role],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("L'insertion de l'utilisateur n'a retourné aucune ligne");
  }
  return toUser(row);
}

/** Comme `createUser`, mais dans la transaction d'un appelant (compte créé avec son profil, son club...). */
export async function insertUser(client: PoolClient, input: CreateUserInput): Promise<User> {
  const { rows } = await client.query<PublicUserRow>(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, $3)
     RETURNING id, email, role, created_at`,
    [input.email, input.passwordHash, input.role],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("L'insertion de l'utilisateur n'a retourné aucune ligne");
  }
  return toUser(row);
}
