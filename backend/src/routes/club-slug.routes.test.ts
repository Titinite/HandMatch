import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { createClubWithOwner } from "../repositories/club.repository.js";
import { findCommuneById } from "../repositories/commune.repository.js";

vi.mock("../repositories/commune.repository.js", () => ({ findCommuneById: vi.fn() }));
vi.mock("../repositories/club.repository.js", () => ({ createClubWithOwner: vi.fn() }));

const COMMUNE_ID = "5b0a3f1e-8f4a-4a53-9d0c-2f6f0e3a9c11";

function uniqueViolation(constraint: string): Error {
  return Object.assign(new Error("clé dupliquée"), { code: "23505", constraint });
}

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

async function register(body: Record<string, unknown>) {
  return request(createApp()).post("/api/v1/clubs/register").send(body);
}

function slugsTried(): (string | undefined)[] {
  return vi.mocked(createClubWithOwner).mock.calls.map(([input]) => input.slug);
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

describe("POST /api/v1/clubs/register : slug", () => {
  it("construit le slug sur le nom du club", async () => {
    const response = await register(payload());

    expect(response.status).toBe(201);
    expect(slugsTried()).toEqual(["as-handball-exemple"]);
  });

  it("ignore un slug envoyé par le client", async () => {
    await register(payload({ slug: "pirate" }));

    expect(slugsTried()).toEqual(["as-handball-exemple"]);
  });

  it("réessaie avec la ville, puis un numéro, si le slug est déjà pris", async () => {
    vi.mocked(createClubWithOwner)
      .mockRejectedValueOnce(uniqueViolation("clubs_slug_key"))
      .mockRejectedValueOnce(uniqueViolation("clubs_slug_key"));

    const response = await register(payload());

    expect(response.status).toBe(201);
    expect(slugsTried()).toEqual([
      "as-handball-exemple",
      "as-handball-exemple-bordeaux",
      "as-handball-exemple-bordeaux-2",
    ]);
  });

  it("abandonne après 5 collisions, sans rien révéler", async () => {
    vi.mocked(createClubWithOwner).mockRejectedValue(uniqueViolation("clubs_slug_key"));

    const response = await register(payload());

    expect(response.status).toBe(500);
    expect(createClubWithOwner).toHaveBeenCalledTimes(5);
    expect(JSON.stringify(response.body)).not.toContain("clubs_slug_key");
  });

  it("garde l'erreur d'email déjà utilisé, sans réessayer", async () => {
    vi.mocked(createClubWithOwner).mockRejectedValue(uniqueViolation("users_email_key"));

    const response = await register(payload());

    expect(response.status).toBe(409);
    expect((response.body as { code: string }).code).toBe("EMAIL_ALREADY_USED");
    expect(createClubWithOwner).toHaveBeenCalledTimes(1);
  });

  it("ne donne jamais un segment réservé de l'API comme slug", async () => {
    await register(payload({ name: "Me" }));

    expect(slugsTried()).toEqual(["me-club"]);
  });
});
