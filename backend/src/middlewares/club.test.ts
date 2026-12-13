import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { VerificationStatus } from "../domain/club-status.js";
import { findClubAccessByUserId } from "../repositories/own-club.repository.js";
import { signSession } from "../services/token.service.js";
import { requireAuth, requireRole } from "./auth.js";
import { requireClub, requireVerifiedClub } from "./club.js";
import { errorHandler } from "./error-handler.js";

vi.mock("../repositories/own-club.repository.js", () => ({
  findClubAccessByUserId: vi.fn(),
}));

function createTestApp(): express.Express {
  const app = express();
  app.use(cookieParser());
  app.post("/offres", requireAuth, requireRole("club"), requireVerifiedClub, (req, res) => {
    res.json({ clubId: req.club?.id });
  });
  app.get("/mon-club", requireAuth, requireRole("club"), requireClub, (req, res) => {
    res.json({ clubId: req.club?.id });
  });
  app.use(errorHandler);
  return app;
}

async function clubCookie(role: "club" | "joueur" = "club"): Promise<string> {
  return `handmatch_session=${await signSession({ userId: "u1", role })}`;
}

function clubWithStatus(verificationStatus: VerificationStatus): void {
  vi.mocked(findClubAccessByUserId).mockResolvedValue({ id: "c1", verificationStatus });
}

beforeEach(() => {
  vi.mocked(findClubAccessByUserId).mockReset();
});

describe("requireVerifiedClub", () => {
  it("laisse passer un club vérifié", async () => {
    clubWithStatus("verifie");

    const response = await request(createTestApp())
      .post("/offres")
      .set("Cookie", await clubCookie());

    expect(response.status).toBe(200);
    expect(response.body.clubId).toBe("c1");
  });

  it.each<VerificationStatus>(["en_attente", "refuse", "suspendu"])(
    "refuse un club %s avec un 403 explicite",
    async (status) => {
      clubWithStatus(status);

      const response = await request(createTestApp())
        .post("/offres")
        .set("Cookie", await clubCookie());

      expect(response.status).toBe(403);
      expect(response.body.code).toBe("CLUB_NOT_VERIFIED");
      expect(response.body.details).toEqual({ verificationStatus: status });
      expect(response.body.message).toMatch(/club/i);
    },
  );

  it("ignore un statut fourni par le client : seul celui de la base compte", async () => {
    clubWithStatus("en_attente");

    const response = await request(createTestApp())
      .post("/offres?verificationStatus=verifie")
      .set("Cookie", await clubCookie())
      .send({ verificationStatus: "verifie" });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe("CLUB_NOT_VERIFIED");
  });

  it("renvoie 404 pour un compte club sans club", async () => {
    vi.mocked(findClubAccessByUserId).mockResolvedValue(null);

    const response = await request(createTestApp())
      .post("/offres")
      .set("Cookie", await clubCookie());

    expect(response.status).toBe(404);
    expect(response.body.code).toBe("CLUB_NOT_FOUND");
  });

  it("refuse un autre rôle avant de lire le club", async () => {
    const response = await request(createTestApp())
      .post("/offres")
      .set("Cookie", await clubCookie("joueur"));

    expect(response.status).toBe(403);
    expect(findClubAccessByUserId).not.toHaveBeenCalled();
  });

  it("renvoie 401 sans session", async () => {
    const response = await request(createTestApp()).post("/offres");

    expect(response.status).toBe(401);
  });
});

describe("requireClub", () => {
  it.each<VerificationStatus>(["en_attente", "verifie", "refuse", "suspendu"])(
    "charge le club quel que soit son statut (%s)",
    async (status) => {
      clubWithStatus(status);

      const response = await request(createTestApp())
        .get("/mon-club")
        .set("Cookie", await clubCookie());

      expect(response.status).toBe(200);
      expect(response.body.clubId).toBe("c1");
    },
  );
});
