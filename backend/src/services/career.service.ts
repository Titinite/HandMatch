import { MAX_CAREER_ENTRIES } from "../domain/career.js";
import type { CareerEntry } from "../repositories/career.repository.js";
import {
  createCareerEntry,
  deleteCareerEntry,
  listCareerEntries,
  updateCareerEntry,
} from "../repositories/career.repository.js";
import type { CareerEntryInput } from "../schemas/career.schema.js";
import { AppError } from "../utils/app-error.js";
import { profileNotFound } from "./own-profile.service.js";

function entryNotFound(): AppError {
  return new AppError(404, "CAREER_ENTRY_NOT_FOUND", "Entrée de carrière introuvable");
}

export async function listCareer(userId: string): Promise<CareerEntry[]> {
  const entries = await listCareerEntries(userId);
  if (!entries) {
    throw profileNotFound();
  }
  return entries;
}

export async function addCareerEntry(
  userId: string,
  input: CareerEntryInput,
): Promise<CareerEntry> {
  const result = await createCareerEntry(userId, input, MAX_CAREER_ENTRIES);
  if (result === "not_found") {
    throw profileNotFound();
  }
  if (result === "limit_reached") {
    throw new AppError(
      409,
      "CAREER_LIMIT_REACHED",
      `Vous ne pouvez pas renseigner plus de ${String(MAX_CAREER_ENTRIES)} clubs`,
    );
  }
  return result;
}

/** Une entrée inconnue ou appartenant à un autre compte donne la même erreur. */
export async function replaceCareerEntry(
  userId: string,
  entryId: string,
  input: CareerEntryInput,
): Promise<CareerEntry> {
  const entry = await updateCareerEntry(userId, entryId, input);
  if (!entry) {
    throw entryNotFound();
  }
  return entry;
}

export async function removeCareerEntry(userId: string, entryId: string): Promise<void> {
  if (!(await deleteCareerEntry(userId, entryId))) {
    throw entryNotFound();
  }
}
