import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { createCrossSiteGuard } from "./cross-site.js";
import { errorHandler } from "./error-handler.js";

function createTestApp(allowedOrigins: readonly string[] = []): express.Express {
  const app = express();
  app.use(createCrossSiteGuard(allowedOrigins));
  app.get("/lecture", (_req, res) => {
    res.json({ ok: true });
  });
  app.all("/ecriture", (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

describe("createCrossSiteGuard", () => {
  it.each(["post", "put", "patch", "delete"] as const)(
    "refuse une requête %s venant d'un autre site",
    async (method) => {
      const response = await request(createTestApp())
        [method]("/ecriture")
        .set("Sec-Fetch-Site", "cross-site");

      expect(response.status).toBe(403);
      expect(response.body.code).toBe("CROSS_SITE_REQUEST");
    },
  );

  it("refuse aussi une requête venant d'un autre sous-domaine (same-site)", async () => {
    const response = await request(createTestApp())
      .post("/ecriture")
      .set("Sec-Fetch-Site", "same-site");

    expect(response.status).toBe(403);
  });

  it.each(["same-origin", "none"])("accepte une requête %s", async (site) => {
    const response = await request(createTestApp()).post("/ecriture").set("Sec-Fetch-Site", site);

    expect(response.status).toBe(200);
  });

  it("accepte une requête sans en-tête (client hors navigateur)", async () => {
    const response = await request(createTestApp()).post("/ecriture");

    expect(response.status).toBe(200);
  });

  it("accepte une lecture venant d'un autre site", async () => {
    const response = await request(createTestApp())
      .get("/lecture")
      .set("Sec-Fetch-Site", "cross-site");

    expect(response.status).toBe(200);
  });

  it("accepte une écriture inter-sites depuis une origine autorisée, pas depuis une autre", async () => {
    const app = createTestApp(["https://app.exemple.fr"]);

    const allowed = await request(app)
      .post("/ecriture")
      .set("Sec-Fetch-Site", "cross-site")
      .set("Origin", "https://app.exemple.fr");
    const other = await request(app)
      .post("/ecriture")
      .set("Sec-Fetch-Site", "cross-site")
      .set("Origin", "https://pirate.test");

    expect(allowed.status).toBe(200);
    expect(other.status).toBe(403);
  });
});

describe("protection CSRF de l'application", () => {
  it("refuse une connexion émise depuis un autre site avant tout traitement", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/login")
      .set("Sec-Fetch-Site", "cross-site")
      .send({ email: "a@exemple.fr", password: "x" });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe("CROSS_SITE_REQUEST");
  });

  it("laisse passer la même origine jusqu'à la validation des données", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/login")
      .set("Sec-Fetch-Site", "same-origin")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });
});
