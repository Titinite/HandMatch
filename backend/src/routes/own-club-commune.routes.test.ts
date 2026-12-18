import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { findCommuneById } from "../repositories/commune.repository.js";
import type { OwnClub } from "../repositories/own-club.repository.js";
import { applyClubPatch, findOwnClub } from "../repositories/own-club.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/commune.repository.js", () => ({ findCommuneById: vi.fn() }));
vi.mock("../repositories/own-club.repository.js", () => ({
  findClubAccessByUserId: vi.fn(),
  findOwnClub: vi.fn(),
  applyClubPatch: vi.fn(),
}));

const COMMUNE_ID = "5b0a3f1e-8f4a-4a53-9d0c-2f6f0e3a9c11";

const club: OwnClub = {
  id: "c1",
  name: "AS Handball Exemple",
  city: "Mérignac",
  communeId: COMMUNE_ID,
  ffhbNumber: "1234567",
  contactEmail: "club@exemple.fr",
  foundedOn: null,
  verificationStatus: "verifie",
  verificationNote: null,
  teams: [],
};

async function patch(body: object) {
  const cookie = `handmatch_session=${await signSession({ userId: "u1", role: "club" })}`;
  return request(createApp()).patch("/api/v1/clubs/me").set("Cookie", cookie).send(body);
}

beforeEach(() => {
  vi.mocked(findCommuneById).mockReset().mockResolvedValue({ id: COMMUNE_ID, name: "Mérignac" });
  vi.mocked(findOwnClub).mockReset().mockResolvedValue(club);
  vi.mocked(applyClubPatch).mockReset().mockResolvedValue({ kind: "updated" });
});

describe("PATCH /api/v1/clubs/me : commune", () => {
  it("enregistre la commune choisie et en déduit la ville", async () => {
    const response = await patch({ communeId: COMMUNE_ID });

    expect(response.status).toBe(200);
    expect(applyClubPatch).toHaveBeenCalledWith("u1", { communeId: COMMUNE_ID, city: "Mérignac" });
    expect(response.body).toMatchObject({ club: { city: "Mérignac", communeId: COMMUNE_ID } });
  });

  it("refuse une commune inconnue", async () => {
    vi.mocked(findCommuneById).mockResolvedValue(null);

    const response = await patch({ communeId: COMMUNE_ID });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "VALIDATION_ERROR",
      details: [{ field: "communeId", message: "Commune inconnue" }],
    });
    expect(applyClubPatch).not.toHaveBeenCalled();
  });

  it("ne permet plus de saisir la ville librement", async () => {
    const response = await patch({ city: "Ville inventée" });

    expect(response.status).toBe(400);
    expect(applyClubPatch).not.toHaveBeenCalled();
  });
});
