import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { Club } from "../repositories/club.repository.js";
import { createClubWithOwner } from "../repositories/club.repository.js";
import { findCommuneById } from "../repositories/commune.repository.js";

vi.mock("../repositories/commune.repository.js", () => ({ findCommuneById: vi.fn() }));

// Base simulée : l'unicité de l'email (insensible à la casse) et du numéro FFHB est reproduite.
vi.mock("../repositories/club.repository.js", () => ({
  createClubWithOwner: vi.fn(),
}));

const PASSWORD = "un-mot-de-passe-solide";
const COMMUNE_ID = "5b0a3f1e-8f4a-4a53-9d0c-2f6f0e3a9c11";
const emails = new Set<string>();
const ffhbNumbers = new Set<string>();

function uniqueViolation(constraint: string): Error {
  return Object.assign(new Error("clé dupliquée"), { code: "23505", constraint });
}

beforeEach(() => {
  emails.clear();
  ffhbNumbers.clear();
  vi.mocked(findCommuneById).mockReset().mockResolvedValue({ id: COMMUNE_ID, name: "Bordeaux" });

  vi.mocked(createClubWithOwner).mockReset();
  vi.mocked(createClubWithOwner).mockImplementation((input) => {
    const email = input.email.toLowerCase();
    if (emails.has(email)) {
      return Promise.reject(uniqueViolation("users_email_key"));
    }
    if (ffhbNumbers.has(input.ffhbNumber)) {
      return Promise.reject(uniqueViolation("clubs_ffhb_number_key"));
    }
    emails.add(email);
    ffhbNumbers.add(input.ffhbNumber);

    const club: Club = {
      id: crypto.randomUUID(),
      name: input.name,
      city: input.city,
      communeId: input.communeId,
      verificationStatus: "en_attente",
      teams: input.teams.map((team) => ({ id: crypto.randomUUID(), ...team })),
    };
    return Promise.resolve({
      user: { id: crypto.randomUUID(), email: input.email, role: "club", createdAt: new Date() },
      club,
    });
  });
});

function clubPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "AS Handball Exemple",
    communeId: COMMUNE_ID,
    ffhbNumber: "1234567",
    teams: [
      { level: "regionale_1", gender: "masculin" },
      { level: "regionale_1", gender: "feminin" },
      { level: "u18", gender: "mixte" },
    ],
    email: "club@exemple.fr",
    password: PASSWORD,
    ...overrides,
  };
}

describe("POST /api/v1/clubs/register", () => {
  it("crée le compte et le club en attente de vérification, et ouvre la session", async () => {
    const response = await request(createApp()).post("/api/v1/clubs/register").send(clubPayload());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      user: { email: "club@exemple.fr", role: "club" },
      club: {
        name: "AS Handball Exemple",
        city: "Bordeaux",
        verificationStatus: "en_attente",
        teams: [
          { name: "Régionale 1 masculine", level: "regionale_1", gender: "masculin" },
          { name: "Régionale 1 féminine", level: "regionale_1", gender: "feminin" },
          { name: "U18", level: "u18", gender: "mixte" },
        ],
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/i);

    const cookie = (response.get("Set-Cookie") ?? []).join(";");
    expect(cookie).toContain("handmatch_session=");
    expect(cookie).toContain("HttpOnly");
  });

  it("impose le rôle club : un rôle envoyé par le client est ignoré", async () => {
    const response = await request(createApp())
      .post("/api/v1/clubs/register")
      .send(clubPayload({ role: "admin" }));

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("club");
    expect(vi.mocked(createClubWithOwner).mock.calls[0]?.[0]).not.toHaveProperty("role");
  });

  it("refuse un numéro FFHB déjà enregistré sans révéler le club concerné", async () => {
    const app = createApp();
    await request(app)
      .post("/api/v1/clubs/register")
      .send(clubPayload({ name: "Club Secret", email: "premier@exemple.fr" }));

    const response = await request(app)
      .post("/api/v1/clubs/register")
      .send(clubPayload({ email: "second@exemple.fr" }));

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("FFHB_ALREADY_USED");
    expect(JSON.stringify(response.body)).not.toContain("Club Secret");
    expect(response.get("Set-Cookie")).toBeUndefined();
  });

  it("refuse un email déjà utilisé, sans tenir compte de la casse", async () => {
    const app = createApp();
    await request(app).post("/api/v1/clubs/register").send(clubPayload());

    const response = await request(app)
      .post("/api/v1/clubs/register")
      .send(clubPayload({ ffhbNumber: "7654321", email: "CLUB@exemple.fr" }));

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("EMAIL_ALREADY_USED");
  });

  it.each(["123456", "12345678", "abcdefg", "123 4567", ""])(
    "refuse le numéro FFHB au format invalide « %s »",
    async (ffhbNumber) => {
      const response = await request(createApp())
        .post("/api/v1/clubs/register")
        .send(clubPayload({ ffhbNumber }));

      expect(response.status).toBe(400);
      expect(response.body.code).toBe("VALIDATION_ERROR");
      expect(response.body.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: "ffhbNumber" })]),
      );
      expect(createClubWithOwner).not.toHaveBeenCalled();
    },
  );

  it("accepte un numéro FFHB entouré d'espaces en le nettoyant", async () => {
    const response = await request(createApp())
      .post("/api/v1/clubs/register")
      .send(clubPayload({ ffhbNumber: " 1234567 " }));

    expect(response.status).toBe(201);
    expect(vi.mocked(createClubWithOwner).mock.calls[0]?.[0].ffhbNumber).toBe("1234567");
  });

  it.each([
    ["aucune équipe", []],
    ["un niveau inconnu", [{ level: "inconnu", gender: "mixte" }]],
    ["un genre inconnu", [{ level: "u18", gender: "autre" }]],
    ["un genre manquant", [{ level: "u18" }]],
    [
      "une équipe en double",
      [
        { level: "u18", gender: "mixte" },
        { level: "u18", gender: "mixte" },
      ],
    ],
  ])("refuse %s", async (_label, teams) => {
    const response = await request(createApp())
      .post("/api/v1/clubs/register")
      .send(clubPayload({ teams }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(createClubWithOwner).not.toHaveBeenCalled();
  });

  it.each([
    ["un mot de passe trop court", { password: "court" }],
    ["un email invalide", { email: "pas-un-email" }],
    ["un nom vide", { name: "  " }],
    ["une commune absente", { communeId: undefined }],
    ["une commune invalide", { communeId: "pas-un-uuid" }],
  ])("refuse %s", async (_label, overrides) => {
    const response = await request(createApp())
      .post("/api/v1/clubs/register")
      .send(clubPayload(overrides));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(createClubWithOwner).not.toHaveBeenCalled();
  });

  it("renvoie une erreur générique sans ouvrir de session si l'enregistrement échoue", async () => {
    vi.mocked(createClubWithOwner).mockRejectedValue(new Error("panne de base"));

    const response = await request(createApp()).post("/api/v1/clubs/register").send(clubPayload());

    expect(response.status).toBe(500);
    expect(response.body.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(response.body)).not.toContain("panne de base");
    expect(response.get("Set-Cookie")).toBeUndefined();
  });
});
