import { hash } from "@node-rs/argon2";

import { getAgeStatus, todayInParis } from "../domain/age.js";
import { CURRENT_LEGAL_VERSIONS, LEGAL_DOCUMENTS } from "../domain/legal.js";
import { buildProfileSlug } from "../domain/profile-slug.js";
import type { Profile } from "../repositories/profile.repository.js";
import { createProfileAccount } from "../repositories/profile.repository.js";
import type { User } from "../repositories/user.repository.js";
import type { RegisterProfileInput } from "../schemas/profile.schema.js";
import { AppError } from "../utils/app-error.js";
import { toClubConflictError } from "./club-errors.js";

const MAX_SLUG_ATTEMPTS = 3;

const MINOR_NOT_SUPPORTED_MESSAGE =
  "L'inscription des moins de 18 ans n'est pas encore disponible sur HandMatch.";

function isSlugCollision(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "constraint" in error &&
    error.constraint === "profiles_slug_key"
  );
}

/**
 * Inscrit un profil majeur : compte, profil actif et acceptations légales en une transaction.
 * Un mineur est refusé tant que le parcours de consentement parental n'existe pas : aucun
 * mineur ne doit pouvoir créer de profil sans mécanisme de protection.
 */
export async function registerProfile(
  input: RegisterProfileInput,
  today: string = todayInParis(),
): Promise<{ user: User; profile: Profile }> {
  if (getAgeStatus(input.dateOfBirth, today).isMinor) {
    throw new AppError(400, "VALIDATION_ERROR", "Les données envoyées sont invalides", [
      { field: "dateOfBirth", message: MINOR_NOT_SUPPORTED_MESSAGE },
    ]);
  }

  // Argon2id est l'algorithme par défaut de @node-rs/argon2.
  const passwordHash = await hash(input.password);
  // La version acceptée est celle du serveur : le client ne la choisit pas.
  const acceptances = LEGAL_DOCUMENTS.map((document) => ({
    document,
    version: CURRENT_LEGAL_VERSIONS[document],
  }));

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await createProfileAccount({
        email: input.email,
        passwordHash,
        role: input.role,
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        slug: buildProfileSlug(input.firstName),
        acceptances,
      });
    } catch (error) {
      if (isSlugCollision(error) && attempt < MAX_SLUG_ATTEMPTS) {
        continue;
      }
      // Même correspondance (email déjà utilisé) que pour l'inscription d'un club.
      const conflict = toClubConflictError(error);
      if (conflict) {
        throw conflict;
      }
      throw error;
    }
  }
}
