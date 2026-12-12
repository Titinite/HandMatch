import { hash } from "@node-rs/argon2";

import { buildTeamName } from "../domain/club-levels.js";
import type { Club } from "../repositories/club.repository.js";
import { createClubWithOwner } from "../repositories/club.repository.js";
import type { User } from "../repositories/user.repository.js";
import type { RegisterClubInput } from "../schemas/club.schema.js";
import { AppError } from "../utils/app-error.js";

const PG_UNIQUE_VIOLATION = "23505";

/** Nom de la contrainte d'unicité violée, ou `null` si l'erreur n'en est pas une. */
function getViolatedConstraint(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === PG_UNIQUE_VIOLATION &&
    "constraint" in error &&
    typeof error.constraint === "string"
  ) {
    return error.constraint;
  }
  return null;
}

export async function registerClub(input: RegisterClubInput): Promise<{ user: User; club: Club }> {
  // Argon2id est l'algorithme par défaut de @node-rs/argon2.
  const passwordHash = await hash(input.password);

  try {
    return await createClubWithOwner({
      email: input.email,
      passwordHash,
      name: input.name,
      city: input.city,
      ffhbNumber: input.ffhbNumber,
      teams: input.teams.map(({ level, gender }) => ({
        name: buildTeamName(level, gender),
        level,
        gender,
      })),
    });
  } catch (error) {
    const constraint = getViolatedConstraint(error);
    if (constraint === "users_email_key") {
      throw new AppError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email");
    }
    if (constraint === "clubs_ffhb_number_key") {
      // Aucun détail sur le club concerné : le numéro peut avoir été usurpé.
      throw new AppError(
        409,
        "FFHB_ALREADY_USED",
        "Ce numéro FFHB ne peut pas être utilisé. Si vous pensez à une erreur, contactez HandMatch.",
      );
    }
    throw error;
  }
}
