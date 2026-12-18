import { hash } from "@node-rs/argon2";

import { buildTeamName } from "../domain/club-levels.js";
import type { Club } from "../repositories/club.repository.js";
import { createClubWithOwner } from "../repositories/club.repository.js";
import type { User } from "../repositories/user.repository.js";
import type { RegisterClubInput } from "../schemas/club.schema.js";
import { toClubConflictError } from "./club-errors.js";
import { requireCommune } from "./commune.service.js";

export async function registerClub(input: RegisterClubInput): Promise<{ user: User; club: Club }> {
  // La ville affichée suit la commune choisie : elle n'est jamais saisie librement.
  const commune = await requireCommune(input.communeId);
  // Argon2id est l'algorithme par défaut de @node-rs/argon2.
  const passwordHash = await hash(input.password);

  try {
    return await createClubWithOwner({
      email: input.email,
      passwordHash,
      name: input.name,
      city: commune.name,
      communeId: commune.id,
      ffhbNumber: input.ffhbNumber,
      teams: input.teams.map(({ level, gender }) => ({
        name: buildTeamName(level, gender),
        level,
        gender,
      })),
    });
  } catch (error) {
    const conflict = toClubConflictError(error);
    if (conflict) {
      throw conflict;
    }
    throw error;
  }
}
