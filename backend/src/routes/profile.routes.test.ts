import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { CURRENT_LEGAL_VERSIONS } from "../domain/legal.js";
import { createProfileAccount } from "../repositories/profile.repository.js";

vi.mock("../repositories/profile.repository.js", () => ({ createProfileAccount: vi.fn() }));

const PASSWORD = "un-mot-de-passe-solide";
const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*-[0-9a-f]{6}$/;

function uniqueViolation(constraint: string): Error {
  return Object.assign(new Error("clé dupliquée"), { code: "23505", constraint });
}

function payload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    firstName: "Karim",
    lastName: "Benali",
    dateOfBirth: "2000-05-14",
    gender: "masculin",
    role: "joueur",
    email: "karim@exemple.fr",
    password: PASSWORD,
    acceptedCgu: true,
    acceptedPrivacy: true,
    ...overrides,
  };
}

async function register(body: Record<string, unknown>) {
  return request(createApp()).post("/api/v1/profiles/register").send(body);
}

beforeEach(() => {
  vi.mocked(createProfileAccount)
    .mockReset()
    .mockImplementation((input) =>
      Promise.resolve({
        user: { id: "u1", email: input.email, role: input.role, createdAt: new Date() },
        profile: { id: "p1", slug: input.slug, firstName: input.firstName, status: "actif" },
      }),
    );
});

describe("POST /api/v1/profiles/register", () => {
  it("crée le compte et un profil actif, et ouvre la session", async () => {
    const response = await register(payload());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      user: { email: "karim@exemple.fr", role: "joueur" },
      profile: { id: "p1", firstName: "Karim", status: "actif" },
    });
    expect((response.body as { profile: { slug: string } }).profile.slug).toMatch(SLUG_FORMAT);

    const cookie = (response.get("Set-Cookie") ?? []).join(";");
    expect(cookie).toContain("handmatch_session=");
    expect(cookie).toContain("HttpOnly");
  });

  it("ne renvoie ni mot de passe, ni nom de famille, ni date de naissance", async () => {
    const response = await register(payload());
    const body = JSON.stringify(response.body);

    expect(body).not.toMatch(/password|hash/i);
    expect(body).not.toContain("Benali");
    expect(body).not.toContain("2000-05-14");
  });

  it("enregistre les deux acceptations avec les versions en vigueur", async () => {
    await register(payload());

    expect(createProfileAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        acceptances: [
          { document: "cgu", version: CURRENT_LEGAL_VERSIONS.cgu },
          { document: "privacy", version: CURRENT_LEGAL_VERSIONS.privacy },
        ],
      }),
    );
  });

  it("stocke un hash Argon2id, jamais le mot de passe en clair", async () => {
    await register(payload());

    const input = vi.mocked(createProfileAccount).mock.calls[0]?.[0];
    expect(input?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(input)).not.toContain(PASSWORD);
  });

  it.each(["joueur", "entraineur", "benevole"])("accepte le rôle %s", async (role) => {
    const response = await register(payload({ role }));

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ user: { role } });
  });

  it.each(["club", "admin", "parent", "inconnu"])("refuse le rôle %s", async (role) => {
    const response = await register(payload({ role }));

    expect(response.status).toBe(400);
    expect((response.body as { code: string }).code).toBe("VALIDATION_ERROR");
    expect(createProfileAccount).not.toHaveBeenCalled();
  });

  it.each([
    ["les CGU refusées", { acceptedCgu: false }, "acceptedCgu"],
    ["les CGU absentes", { acceptedCgu: undefined }, "acceptedCgu"],
    ["la confidentialité refusée", { acceptedPrivacy: false }, "acceptedPrivacy"],
    ["la confidentialité en texte", { acceptedPrivacy: "true" }, "acceptedPrivacy"],
  ])("refuse l'inscription avec %s, sans créer de compte", async (_label, overrides, field) => {
    const response = await register(payload(overrides));

    expect(response.status).toBe(400);
    expect((response.body as { details: { field: string }[] }).details[0]?.field).toBe(field);
    expect(createProfileAccount).not.toHaveBeenCalled();
    expect(response.get("Set-Cookie")).toBeUndefined();
  });

  it("refuse un mineur avec un message clair sur la date de naissance, sans créer de compte", async () => {
    const minor = `${String(new Date().getFullYear() - 10)}-06-15`;

    const response = await register(payload({ dateOfBirth: minor }));

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "VALIDATION_ERROR",
      details: [{ field: "dateOfBirth", message: expect.stringContaining("moins de 18 ans") }],
    });
    expect(createProfileAccount).not.toHaveBeenCalled();
    expect(response.get("Set-Cookie")).toBeUndefined();
  });

  it("accepte un majeur", async () => {
    const adult = `${String(new Date().getFullYear() - 30)}-06-15`;

    const response = await register(payload({ dateOfBirth: adult }));

    expect(response.status).toBe(201);
  });

  it.each(["2999-01-01", "1800-01-01", "2000-02-30", "n'importe quoi", ""])(
    "refuse la date de naissance « %s »",
    async (dateOfBirth) => {
      const response = await register(payload({ dateOfBirth }));

      expect(response.status).toBe(400);
      expect(createProfileAccount).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["un prénom avec un chiffre", { firstName: "K4rim" }],
    ["un prénom vide", { firstName: "  " }],
    ["un nom vide", { lastName: "" }],
    ["un nom trop long", { lastName: "a".repeat(61) }],
    ["un mot de passe trop court", { password: "court" }],
    ["un email invalide", { email: "pas-un-email" }],
  ])("refuse %s", async (_label, overrides) => {
    const response = await register(payload(overrides));

    expect(response.status).toBe(400);
    expect(createProfileAccount).not.toHaveBeenCalled();
  });

  it.each([
    ["Jean-Pierre", "jean-pierre"],
    ["Éloïse", "eloise"],
    ["N'Diaye", "n-diaye"],
  ])("accepte le prénom « %s » et en fait le slug « %s-… »", async (firstName, slugStart) => {
    const response = await register(payload({ firstName }));

    expect(response.status).toBe(201);
    expect((response.body as { profile: { slug: string } }).profile.slug).toMatch(
      new RegExp(`^${slugStart}-[0-9a-f]{6}$`),
    );
  });

  it("ignore le statut, le slug et l'identifiant envoyés par le client", async () => {
    await register(payload({ status: "desactive", slug: "pirate", id: "autre", userId: "x" }));

    const input = vi.mocked(createProfileAccount).mock.calls[0]?.[0];
    expect(input).not.toHaveProperty("status");
    expect(input).not.toHaveProperty("id");
    expect(input?.slug).not.toBe("pirate");
    expect(input?.slug).toMatch(SLUG_FORMAT);
  });

  it("renvoie 409 si l'email est déjà utilisé", async () => {
    vi.mocked(createProfileAccount).mockRejectedValue(uniqueViolation("users_email_key"));

    const response = await register(payload());

    expect(response.status).toBe(409);
    expect((response.body as { code: string }).code).toBe("EMAIL_ALREADY_USED");
    expect(response.get("Set-Cookie")).toBeUndefined();
  });

  it("réessaie avec un autre slug en cas de collision", async () => {
    vi.mocked(createProfileAccount).mockRejectedValueOnce(uniqueViolation("profiles_slug_key"));

    const response = await register(payload());

    expect(response.status).toBe(201);
    expect(createProfileAccount).toHaveBeenCalledTimes(2);
  });

  it("abandonne après 3 collisions de slug, sans rien révéler", async () => {
    vi.mocked(createProfileAccount).mockRejectedValue(uniqueViolation("profiles_slug_key"));

    const response = await register(payload());

    expect(response.status).toBe(500);
    expect(createProfileAccount).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(response.body)).not.toContain("profiles_slug_key");
  });

  it("renvoie une erreur générique sans ouvrir de session si l'enregistrement échoue", async () => {
    vi.mocked(createProfileAccount).mockRejectedValue(new Error("panne de base"));

    const response = await register(payload());

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain("panne de base");
    expect(response.get("Set-Cookie")).toBeUndefined();
  });
});

describe("POST /api/v1/profiles/register : genre", () => {
  it.each(["masculin", "feminin", "non_precise"])("enregistre le genre %s", async (gender) => {
    const response = await register(payload({ gender }));

    expect(response.status).toBe(201);
    expect(createProfileAccount).toHaveBeenCalledWith(expect.objectContaining({ gender }));
  });

  it("refuse une inscription sans genre, sans créer de compte", async () => {
    const withoutGender = payload({ gender: undefined });

    const response = await register(withoutGender);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "VALIDATION_ERROR",
      details: [{ field: "gender", message: "Genre requis" }],
    });
    expect(createProfileAccount).not.toHaveBeenCalled();
  });

  it.each(["mixte", "autre", ""])(
    "refuse le genre « %s », sans créer de compte",
    async (gender) => {
      const response = await register(payload({ gender }));

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        details: [{ field: "gender", message: "Genre invalide" }],
      });
      expect(createProfileAccount).not.toHaveBeenCalled();
    },
  );

  it("ne renvoie pas le genre dans la réponse d'inscription", async () => {
    const response = await register(payload({ gender: "feminin" }));

    expect(JSON.stringify(response.body)).not.toContain("feminin");
  });
});
