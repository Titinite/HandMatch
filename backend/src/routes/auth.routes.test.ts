import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { User, UserWithPassword } from "../repositories/user.repository.js";
import { createUser, findUserByEmail, findUserById } from "../repositories/user.repository.js";

// Base simulée en mémoire ; l'unicité insensible à la casse reproduit le type citext.
vi.mock("../repositories/user.repository.js", () => ({
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
}));

const PASSWORD = "un-mot-de-passe-solide";
const store = new Map<string, UserWithPassword>();

function toUser(user: UserWithPassword): User {
  return { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt };
}

beforeEach(() => {
  store.clear();

  vi.mocked(createUser).mockImplementation((input) => {
    const key = input.email.toLowerCase();
    if (store.has(key)) {
      return Promise.reject(Object.assign(new Error("clé dupliquée"), { code: "23505" }));
    }
    const user: UserWithPassword = {
      id: crypto.randomUUID(),
      email: input.email,
      role: input.role,
      createdAt: new Date(),
      passwordHash: input.passwordHash,
    };
    store.set(key, user);
    return Promise.resolve(toUser(user));
  });

  vi.mocked(findUserByEmail).mockImplementation((email) =>
    Promise.resolve(store.get(email.toLowerCase()) ?? null),
  );

  vi.mocked(findUserById).mockImplementation((id) => {
    const user = [...store.values()].find((candidate) => candidate.id === id);
    return Promise.resolve(user ? toUser(user) : null);
  });
});

function registerPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { email: "joueur@exemple.fr", password: PASSWORD, role: "joueur", ...overrides };
}

describe("POST /api/v1/auth/register", () => {
  it("crée le compte, ouvre la session et ne renvoie jamais le mot de passe", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send(registerPayload());

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ email: "joueur@exemple.fr", role: "joueur" });
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/i);

    const cookie = (response.get("Set-Cookie") ?? []).join(";");
    expect(cookie).toContain("handmatch_session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });

  it("stocke un hash Argon2id, jamais le mot de passe en clair", async () => {
    await request(createApp()).post("/api/v1/auth/register").send(registerPayload());

    const stored = store.get("joueur@exemple.fr");
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.passwordHash).not.toContain(PASSWORD);
  });

  it("refuse le rôle admin", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send(registerPayload({ role: "admin" }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(createUser).not.toHaveBeenCalled();
  });

  it("refuse un mot de passe de moins de 12 caractères", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send(registerPayload({ password: "onze-caract" }));

    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([
      { field: "password", message: "Le mot de passe doit contenir au moins 12 caractères" },
    ]);
  });

  it("refuse un email invalide", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send(registerPayload({ email: "pas-un-email" }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });

  it("refuse un email déjà utilisé, quelle que soit la casse", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send(registerPayload());

    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(registerPayload({ email: "JOUEUR@Exemple.FR" }));

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("EMAIL_ALREADY_USED");
  });
});

describe("POST /api/v1/auth/login", () => {
  it("connecte un utilisateur avec les bons identifiants", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send(registerPayload());

    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "Joueur@exemple.fr", password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe("joueur@exemple.fr");
    expect((response.get("Set-Cookie") ?? []).join(";")).toContain("handmatch_session=");
  });

  it("renvoie la même erreur pour un email inconnu et un mauvais mot de passe", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send(registerPayload());

    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "joueur@exemple.fr", password: "mauvais-mot-de-passe" });
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "inconnu@exemple.fr", password: PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(wrongPassword.get("Set-Cookie")).toBeUndefined();
  });
});

describe("GET /api/v1/auth/me et POST /api/v1/auth/logout", () => {
  it("renvoie 401 sans session", async () => {
    const response = await request(createApp()).get("/api/v1/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.code).toBe("UNAUTHENTICATED");
  });

  it("renvoie 401 avec un cookie falsifié", async () => {
    const response = await request(createApp())
      .get("/api/v1/auth/me")
      .set("Cookie", "handmatch_session=nimporte.quoi.falsifie");

    expect(response.status).toBe(401);
  });

  it("renvoie l'utilisateur connecté, puis 401 après la déconnexion", async () => {
    const agent = request.agent(createApp());
    await agent.post("/api/v1/auth/register").send(registerPayload({ role: "entraineur" }));

    const me = await agent.get("/api/v1/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ email: "joueur@exemple.fr", role: "entraineur" });

    const logout = await agent.post("/api/v1/auth/logout");
    expect(logout.status).toBe(204);

    const afterLogout = await agent.get("/api/v1/auth/me");
    expect(afterLogout.status).toBe(401);
  });
});
