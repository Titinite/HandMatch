import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { OwnClub } from "../repositories/own-club.repository.js";
import { findOwnClub } from "../repositories/own-club.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/own-club.repository.js", () => ({
  findClubAccessByUserId: vi.fn(),
  findOwnClub: vi.fn(),
}));

function club(verificationStatus: VerificationStatus): OwnClub {
  return {
    id: "c1",
    name: "AS Handball Exemple",
    city: "Bordeaux",
    communeId: "m1",
    ffhbNumber: "1234567",
    contactEmail: "club@exemple.fr",
    foundedOn: "1998-05-01",
    verificationStatus,
    verificationNote: "Numéro introuvable à l'annuaire",
    teams: [{ id: "t1", name: "U18", level: "u18", gender: "mixte" }],
  };
}

async function cookie(role: "club" | "joueur"): Promise<string> {
  return `handmatch_session=${await signSession({ userId: "u1", role })}`;
}

beforeEach(() => {
  vi.mocked(findOwnClub).mockReset();
});

describe("GET /api/v1/clubs/me", () => {
  it("renvoie 401 sans session", async () => {
    const response = await request(createApp()).get("/api/v1/clubs/me");

    expect(response.status).toBe(401);
  });

  it("renvoie 403 à un compte qui n'est pas un club", async () => {
    const response = await request(createApp())
      .get("/api/v1/clubs/me")
      .set("Cookie", await cookie("joueur"));

    expect(response.status).toBe(403);
  });

  it("renvoie 404 à un compte club sans club", async () => {
    vi.mocked(findOwnClub).mockResolvedValue(null);

    const response = await request(createApp())
      .get("/api/v1/clubs/me")
      .set("Cookie", await cookie("club"));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe("CLUB_NOT_FOUND");
  });

  it.each<[VerificationStatus, boolean]>([
    ["en_attente", false],
    ["verifie", false],
    ["refuse", true],
    ["suspendu", true],
  ])("statut %s : motif visible = %s", async (status, noteVisible) => {
    vi.mocked(findOwnClub).mockResolvedValue(club(status));

    const response = await request(createApp())
      .get("/api/v1/clubs/me")
      .set("Cookie", await cookie("club"));

    expect(response.status).toBe(200);
    expect(response.body.club).toMatchObject({
      name: "AS Handball Exemple",
      verificationStatus: status,
      teams: [{ name: "U18", level: "u18", gender: "mixte" }],
    });
    expect(response.body.club.verificationNote).toBe(
      noteVisible ? "Numéro introuvable à l'annuaire" : null,
    );
  });
});
