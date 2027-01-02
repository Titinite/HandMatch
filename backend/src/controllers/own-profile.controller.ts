import type { Request, Response } from "express";

import { getAge } from "../domain/age.js";
import { computeCompletion } from "../domain/profile-completion.js";
import type { OwnProfile } from "../repositories/own-profile.repository.js";
import { updateProfileSchema } from "../schemas/profile.schema.js";
import * as ownProfileService from "../services/own-profile.service.js";

/** Liste fermée : l'âge est calculé, la date de naissance et l'identifiant du compte ne sortent pas. */
function toResponse(profile: OwnProfile) {
  return {
    id: profile.id,
    slug: profile.slug,
    firstName: profile.firstName,
    lastName: profile.lastName,
    gender: profile.gender,
    age: getAge(profile.dateOfBirth),
    role: profile.role,
    status: profile.status,
    phone: profile.phone,
    communeId: profile.communeId,
    city: profile.city,
    mobilityKm: profile.mobilityKm,
    positions: profile.positions,
    soughtLevels: profile.soughtLevels,
    functions: profile.functions,
    otherFunctionLabel: profile.otherFunctionLabel,
    ageCategories: profile.ageCategories,
    availabilitySlots: profile.availabilitySlots,
    qualifications: profile.qualifications,
    about: profile.about,
    isAvailable: profile.isAvailable,
    completion: computeCompletion(profile),
  };
}

export async function getOwnProfile(req: Request, res: Response): Promise<void> {
  const profile = await ownProfileService.getOwnProfile(req.auth?.userId ?? "");
  res.status(200).json({ profile: toResponse(profile) });
}

export async function updateOwnProfile(req: Request, res: Response): Promise<void> {
  const patch = updateProfileSchema.parse(req.body);
  const profile = await ownProfileService.updateOwnProfile(req.auth?.userId ?? "", patch);
  res.status(200).json({ profile: toResponse(profile) });
}
