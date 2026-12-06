import cookieParser from "cookie-parser";
import express from "express";
import { SignJWT } from "jose";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { signSession } from "../services/token.service.js";
import { requireAuth, requireRole } from "./auth.js";
import { errorHandler } from "./error-handler.js";

function createTestApp(): express.Express {
  const app = express();
  app.use(cookieParser());
  app.get("/protegee", requireAuth, (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/clubs", requireAuth, requireRole("club"), (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

function cookieFor(token: string): string {
  return `handmatch_session=${token}`;
}

describe("requireAuth", () => {
  it("renvoie 401 sans session", async () => {
    const response = await request(createTestApp()).get("/protegee");

    expect(response.status).toBe(401);
  });

  it("laisse passer une session valide", async () => {
    const token = await signSession({ userId: "u1", role: "joueur" });

    const response = await request(createTestApp())
      .get("/protegee")
      .set("Cookie", cookieFor(token));

    expect(response.status).toBe(200);
  });

  it("refuse un jeton signé avec une autre clé", async () => {
    const forged = await new SignJWT({ role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("u1")
      .setIssuer("handmatch")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("une-autre-cle-une-autre-cle-une-autre-cle"));

    const response = await request(createTestApp())
      .get("/protegee")
      .set("Cookie", cookieFor(forged));

    expect(response.status).toBe(401);
  });

  it("refuse un jeton expiré", async () => {
    // Même clé que l'application (valeur de test), mais déjà expiré.
    const expired = await new SignJWT({ role: "joueur" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("u1")
      .setIssuer("handmatch")
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode("test-secret-test-secret-test-secret-0000"));

    const response = await request(createTestApp())
      .get("/protegee")
      .set("Cookie", cookieFor(expired));

    expect(response.status).toBe(401);
  });
});

describe("requireRole", () => {
  it("renvoie 403 avec un mauvais rôle", async () => {
    const token = await signSession({ userId: "u1", role: "joueur" });

    const response = await request(createTestApp()).get("/clubs").set("Cookie", cookieFor(token));

    expect(response.status).toBe(403);
    expect(response.body.code).toBe("FORBIDDEN");
  });

  it("laisse passer le bon rôle", async () => {
    const token = await signSession({ userId: "u2", role: "club" });

    const response = await request(createTestApp()).get("/clubs").set("Cookie", cookieFor(token));

    expect(response.status).toBe(200);
  });
});
