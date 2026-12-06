import { hash, verify } from "@node-rs/argon2";

import type { RegistrableRole } from "../domain/roles.js";
import type { User, UserWithPassword } from "../repositories/user.repository.js";
import { createUser, findUserByEmail, findUserById } from "../repositories/user.repository.js";
import { AppError } from "../utils/app-error.js";

const PG_UNIQUE_VIOLATION = "23505";

// Hash factice vérifié quand l'email est inconnu : le temps de réponse ne révèle pas
// si un compte existe.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= hash("mot-de-passe-factice");
  return dummyHash;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === PG_UNIQUE_VIOLATION
  );
}

function toPublicUser(user: UserWithPassword): User {
  return { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt };
}

export async function register(input: {
  email: string;
  password: string;
  role: RegistrableRole;
}): Promise<User> {
  // Argon2id est l'algorithme par défaut de @node-rs/argon2.
  const passwordHash = await hash(input.password);

  try {
    return await createUser({ email: input.email, passwordHash, role: input.role });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email");
    }
    throw error;
  }
}

export async function login(input: { email: string; password: string }): Promise<User> {
  const user = await findUserByEmail(input.email);
  const isValid = await verify(user?.passwordHash ?? (await getDummyHash()), input.password);

  if (!user || !isValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect");
  }
  return toPublicUser(user);
}

export async function getCurrentUser(userId: string): Promise<User> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentification requise");
  }
  return user;
}
