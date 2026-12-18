import type { OwnClub, OwnClubPatch, PatchOutcome } from "../repositories/own-club.repository.js";
import { applyClubPatch, findOwnClub } from "../repositories/own-club.repository.js";
import { AppError } from "../utils/app-error.js";
import { toClubConflictError } from "./club-errors.js";
import { requireCommune } from "./commune.service.js";

export async function getOwnClub(userId: string): Promise<OwnClub> {
  const club = await findOwnClub(userId);
  if (!club) {
    throw new AppError(404, "CLUB_NOT_FOUND", "Aucun club n'est associé à ce compte");
  }
  return club;
}

export async function updateOwnClub(userId: string, patch: OwnClubPatch): Promise<OwnClub> {
  let effectivePatch = patch;
  if (patch.communeId !== undefined) {
    // La ville affichée suit la commune choisie : jamais fournie par le client.
    const commune = await requireCommune(patch.communeId);
    effectivePatch = { ...patch, communeId: commune.id, city: commune.name };
  }

  let outcome: PatchOutcome;
  try {
    outcome = await applyClubPatch(userId, effectivePatch);
  } catch (error) {
    const conflict = toClubConflictError(error);
    if (conflict) {
      throw conflict;
    }
    throw error;
  }

  if (outcome.kind === "not_found") {
    throw new AppError(404, "CLUB_NOT_FOUND", "Aucun club n'est associé à ce compte");
  }
  if (outcome.kind === "suspended") {
    throw new AppError(
      403,
      "CLUB_SUSPENDED",
      "Votre club est suspendu : son profil ne peut pas être modifié",
    );
  }
  return getOwnClub(userId);
}
