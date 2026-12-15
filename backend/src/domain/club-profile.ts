import type { VerificationStatus } from "./club-status.js";

/** Un club suspendu ne modifie plus son profil : la suspension relève de la modération. */
export function canEditProfile(status: VerificationStatus): boolean {
  return status !== "suspendu";
}

/**
 * Le numéro FFHB est la base de la confiance : le modifier ouvre une nouvelle vérification,
 * y compris pour un club refusé qui corrige une erreur de saisie.
 */
export function statusAfterFfhbChange(status: VerificationStatus): VerificationStatus {
  return status === "suspendu" ? status : "en_attente";
}
