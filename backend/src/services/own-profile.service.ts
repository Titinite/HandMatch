import { OTHER_FUNCTION } from "../domain/profile-staff.js";
import type { OwnProfile, OwnProfilePatch } from "../repositories/own-profile.repository.js";
import { applyProfilePatch, findOwnProfile } from "../repositories/own-profile.repository.js";
import { AppError } from "../utils/app-error.js";
import { requireCommune } from "./commune.service.js";

export function profileNotFound(): AppError {
  return new AppError(404, "PROFILE_NOT_FOUND", "Aucun profil n'est associé à ce compte");
}

function validationError(details: { field: string; message: string }[]): AppError {
  return new AppError(400, "VALIDATION_ERROR", "Les données envoyées sont invalides", details);
}

export async function getOwnProfile(userId: string): Promise<OwnProfile> {
  const profile = await findOwnProfile(userId);
  if (!profile) {
    throw profileNotFound();
  }
  return profile;
}

/** Un joueur n'a ni fonctions, ni catégories, ni créneaux, ni qualifications : il peut seulement les vider. */
function assertStaffFieldsAllowed(current: OwnProfile, patch: OwnProfilePatch): void {
  if (current.role !== "joueur") {
    return;
  }
  const details: { field: string; message: string }[] = [];
  const message = "Ce champ est réservé aux entraîneurs et aux bénévoles";
  for (const field of [
    "functions",
    "ageCategories",
    "availabilitySlots",
    "qualifications",
  ] as const) {
    if ((patch[field]?.length ?? 0) > 0) {
      details.push({ field, message });
    }
  }
  if (patch.otherFunctionLabel !== undefined && patch.otherFunctionLabel !== null) {
    details.push({ field: "otherFunctionLabel", message });
  }
  if (details.length > 0) {
    throw validationError(details);
  }
}

/**
 * Le libellé accompagne la fonction « autre » : exigé avec elle, refusé sans elle. Quand
 * « autre » est retiré sans toucher au libellé, celui-ci est effacé.
 */
function reconcileOtherFunction(current: OwnProfile, patch: OwnProfilePatch): OwnProfilePatch {
  if (patch.functions === undefined && patch.otherFunctionLabel === undefined) {
    return patch;
  }
  const functions = patch.functions ?? current.functions;
  const label =
    patch.otherFunctionLabel === undefined ? current.otherFunctionLabel : patch.otherFunctionLabel;

  if (functions.includes(OTHER_FUNCTION)) {
    if (label === null) {
      throw validationError([{ field: "otherFunctionLabel", message: "Précisez la fonction" }]);
    }
    return patch;
  }
  if (patch.otherFunctionLabel !== undefined && patch.otherFunctionLabel !== null) {
    throw validationError([
      {
        field: "otherFunctionLabel",
        message: "Le libellé n'est utilisé qu'avec la fonction « autre »",
      },
    ]);
  }
  return current.otherFunctionLabel === null ? patch : { ...patch, otherFunctionLabel: null };
}

export async function updateOwnProfile(
  userId: string,
  patch: OwnProfilePatch,
): Promise<OwnProfile> {
  const current = await getOwnProfile(userId);

  // Le rôle vient de la base : un entraîneur ou un bénévole n'a pas de poste de joueur.
  if (current.role !== "joueur" && patch.positions !== undefined && patch.positions.length > 0) {
    throw validationError([
      { field: "positions", message: "Les postes sont réservés aux joueurs" },
    ]);
  }
  assertStaffFieldsAllowed(current, patch);
  const effectivePatch = reconcileOtherFunction(current, patch);
  if (effectivePatch.communeId !== undefined) {
    await requireCommune(effectivePatch.communeId);
  }

  if ((await applyProfilePatch(userId, effectivePatch)) === "not_found") {
    throw profileNotFound();
  }
  return getOwnProfile(userId);
}
