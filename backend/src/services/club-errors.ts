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

/** Traduit une violation d'unicité (email, numéro FFHB) en erreur 409 ; `null` sinon. */
export function toClubConflictError(error: unknown): AppError | null {
  const constraint = getViolatedConstraint(error);
  if (constraint === "users_email_key") {
    return new AppError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email");
  }
  if (constraint === "clubs_ffhb_number_key") {
    // Aucun détail sur le club concerné : le numéro peut avoir été usurpé.
    return new AppError(
      409,
      "FFHB_ALREADY_USED",
      "Ce numéro FFHB ne peut pas être utilisé. Si vous pensez à une erreur, contactez HandMatch.",
    );
  }
  return null;
}

/** Vrai si l'erreur est une violation de la contrainte d'unicité nommée. */
export function isUniqueViolationOf(error: unknown, constraint: string): boolean {
  return getViolatedConstraint(error) === constraint;
}
