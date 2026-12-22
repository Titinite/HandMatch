import type { OwnProfile, OwnProfilePatch } from "../repositories/own-profile.repository.js";
import { applyProfilePatch, findOwnProfile } from "../repositories/own-profile.repository.js";
import { AppError } from "../utils/app-error.js";
import { requireCommune } from "./commune.service.js";

export function profileNotFound(): AppError {
  return new AppError(404, "PROFILE_NOT_FOUND", "Aucun profil n'est associé à ce compte");
}

export async function getOwnProfile(userId: string): Promise<OwnProfile> {
  const profile = await findOwnProfile(userId);
  if (!profile) {
    throw profileNotFound();
  }
  return profile;
}

export async function updateOwnProfile(
  userId: string,
  patch: OwnProfilePatch,
): Promise<OwnProfile> {
  const current = await getOwnProfile(userId);

  // Le rôle vient de la base : un entraîneur ou un bénévole n'a pas de poste de joueur.
  if (current.role !== "joueur" && patch.positions !== undefined && patch.positions.length > 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Les données envoyées sont invalides", [
      { field: "positions", message: "Les postes sont réservés aux joueurs" },
    ]);
  }
  if (patch.communeId !== undefined) {
    await requireCommune(patch.communeId);
  }

  if ((await applyProfilePatch(userId, patch)) === "not_found") {
    throw profileNotFound();
  }
  return getOwnProfile(userId);
}
