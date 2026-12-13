import type { OwnClub } from "../repositories/own-club.repository.js";
import { findOwnClub } from "../repositories/own-club.repository.js";
import { AppError } from "../utils/app-error.js";

export async function getOwnClub(userId: string): Promise<OwnClub> {
  const club = await findOwnClub(userId);
  if (!club) {
    throw new AppError(404, "CLUB_NOT_FOUND", "Aucun club n'est associé à ce compte");
  }
  return club;
}
