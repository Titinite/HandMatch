import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "./app.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { pingDatabase } from "./repositories/health.repository.js";
import { findUserByEmail } from "./repositories/user.repository.js";

vi.mock("./repositories/health.repository.js", () => ({ pingDatabase: vi.fn() }));
vi.mock("./repositories/user.repository.js", () => ({
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
}));

const ALLOWED_ORIGIN = "https://app.exemple.fr";
const WINDOW_MS = 60_000;

beforeEach(() => {
  vi.mocked(pingDatabase).mockResolvedValue(undefined);
  vi.mocked(findUserByEmail).mockResolvedValue(null);
});

describe("en-têtes de sécurité", () => {
  it("ajoute les en-têtes helmet et masque x-powered-by", async () => {
    const response = await request(createApp()).get("/api/v1/inconnue");

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBeDefined();
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("CORS", () => {
  const app = () => createApp({ corsOrigins: [ALLOWED_ORIGIN] });

  it("autorise l'origine du frontend, avec les cookies", async () => {
    const response = await request(app()).get("/api/v1/inconnue").set("Origin", ALLOWED_ORIGIN);

    expect(response.headers["access-control-allow-origin"]).toBe(ALLOWED_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("n'autorise pas une autre origine", async () => {
    const response = await request(app())
      .get("/api/v1/inconnue")
      .set("Origin", "https://evil.test");

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("répond à la requête préliminaire de l'origine autorisée uniquement", async () => {
    const allowed = await request(app())
      .options("/api/v1/auth/login")
      .set("Origin", ALLOWED_ORIGIN)
      .set("Access-Control-Request-Method", "POST");
    const denied = await request(app())
      .options("/api/v1/auth/login")
      .set("Origin", "https://evil.test")
      .set("Access-Control-Request-Method", "POST");

    expect(allowed.headers["access-control-allow-origin"]).toBe(ALLOWED_ORIGIN);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("ne renvoie aucune autorisation par défaut (aucune origine configurée)", async () => {
    const response = await request(createApp())
      .get("/api/v1/inconnue")
      .set("Origin", ALLOWED_ORIGIN);

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("limitation de débit", () => {
  it("renvoie 429 au format standard au-delà de la limite globale", async () => {
    const app = createApp({ rateLimits: { global: { windowMs: WINDOW_MS, limit: 2 } } });

    expect((await request(app).get("/api/v1/inconnue")).status).toBe(404);
    expect((await request(app).get("/api/v1/inconnue")).status).toBe(404);
    const blocked = await request(app).get("/api/v1/inconnue");

    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("TOO_MANY_REQUESTS");
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("n'applique pas la limite globale au point de santé", async () => {
    const app = createApp({ rateLimits: { global: { windowMs: WINDOW_MS, limit: 1 } } });

    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).get("/api/v1/health")).status).toBe(200);
    }
  });

  it("bloque la connexion après trop d'échecs", async () => {
    const app = createApp({ rateLimits: { login: { windowMs: WINDOW_MS, limit: 2 } } });
    const attempt = () =>
      request(app)
        .post("/api/v1/auth/login")
        .send({ email: "inconnu@exemple.fr", password: "mauvais-mot-de-passe" });

    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("TOO_MANY_REQUESTS");
  });

  it("limite aussi les inscriptions", async () => {
    const app = createApp({ rateLimits: { register: { windowMs: WINDOW_MS, limit: 1 } } });
    const attempt = () => request(app).post("/api/v1/auth/register").send({});

    expect((await attempt()).status).toBe(400);
    expect((await attempt()).status).toBe(429);
  });
});

describe("validation et gestion des erreurs", () => {
  it("renvoie 400 pour un JSON malformé", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": ');

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_JSON");
  });

  it("renvoie 413 pour un corps trop volumineux", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/login")
      .send({ email: "x".repeat(200_000), password: "x" });

    expect(response.status).toBe(413);
    expect(response.body.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("ne révèle ni stack trace ni détail technique sur une erreur interne", async () => {
    const app = express();
    app.get("/panne", () => {
      throw new Error("détail interne confidentiel");
    });
    app.use(errorHandler);

    const response = await request(app).get("/panne");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      code: "INTERNAL_ERROR",
      message: "Une erreur interne est survenue",
      details: null,
    });
    expect(JSON.stringify(response.body)).not.toMatch(/confidentiel|\bat\s/);
  });
});
