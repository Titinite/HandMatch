import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { createClubWithOwner } from "../repositories/club.repository.js";
import { findCommuneById } from "../repositories/commune.repository.js";

vi.mock("../repositories/club.repository.js", () => ({ createClubWithOwner: vi.fn() }));
vi.mock("../repositories/commune.repository.js", () => ({ findCommuneById: vi.fn() }));

const COMMUNE_ID = "5b0a3f1e-8f4a-4a53-9d0c-2f6f0e3a9c11";

function payload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "AS Handball Exemple",
    communeId: COMMUNE_ID,
    ffhbNumber: "1234567",
    teams: [{ level: "u18", gender: "mixte" }],
    email: "club@exemple.fr",
    password: "un-mot-de-passe-solide",
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(findCommuneById).mockReset().mockResolvedValue({ id: COMMUNE_ID, name: "Bordeaux" });
  vi.mocked(createClubWithOwner)
    .mockReset()
    .mockImplementation((input) =>
      Promise.resolve({
        user: { id: "u1", email: input.email, role: "club", createdAt: new Date() },
        club: {
          id: "c1",
          name: input.name,
          city: input.city,
          communeId: input.communeId,
          verificationStatus: "en_attente",
          teams: [],
        },
      }),
    );
});

describe("POST /api/v1/clubs/register : commune", () => {
  it("déduit la ville de la commune choisie et ignore une ville envoyée par le client", async () => {
    const response = await request(createApp())
      .post("/api/v1/clubs/register")
      .send(payload({ city: "Ville inventée" }));

    expect(response.status).toBe(201);
    expect(createClubWithOwner).toHaveBeenCalledWith(
      expect.objectContaining({ city: "Bordeaux", communeId: COMMUNE_ID }),
    );
    expect(response.body).toMatchObject({ club: { city: "Bordeaux", communeId: COMMUNE_ID } });
  });

  it("refuse une commune inconnue, sans rien créer", async () => {
    vi.mocked(findCommuneById).mockResolvedValue(null);

    const response = await request(createApp()).post("/api/v1/clubs/register").send(payload());

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "VALIDATION_ERROR",
      details: [{ field: "communeId", message: "Commune inconnue" }],
    });
    expect(createClubWithOwner).not.toHaveBeenCalled();
  });
});
