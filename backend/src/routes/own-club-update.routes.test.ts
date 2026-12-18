import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { OwnClub } from "../repositories/own-club.repository.js";
import { applyClubPatch, findOwnClub } from "../repositories/own-club.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/own-club.repository.js", () => ({
  findClubAccessByUserId: vi.fn(),
  findOwnClub: vi.fn(),
  applyClubPatch: vi.fn(),
}));

const club: OwnClub = {
  id: "c1",
  name: "AS Handball Exemple",
  city: "Bordeaux",
  communeId: "m1",
  ffhbNumber: "1234567",
  contactEmail: "club@exemple.fr",
  foundedOn: "1998-05-01",
  verificationStatus: "verifie",
  verificationNote: null,
  teams: [],
};

async function cookie(role: "club" | "joueur"): Promise<string> {
  return `handmatch_session=${await signSession({ userId: "u1", role })}`;
}

async function patch(body: unknown, role: "club" | "joueur" = "club") {
  return request(createApp())
    .patch("/api/v1/clubs/me")
    .set("Cookie", await cookie(role))
    .send(body as object);
}

beforeEach(() => {
  vi.mocked(findOwnClub).mockReset().mockResolvedValue(club);
  vi.mocked(applyClubPatch).mockReset().mockResolvedValue({ kind: "updated" });
});

describe("PATCH /api/v1/clubs/me", () => {
  it("renvoie 401 sans session et 403 à un compte qui n'est pas un club", async () => {
    const anonymous = await request(createApp()).patch("/api/v1/clubs/me").send({ name: "Nom" });
    const player = await patch({ name: "Nouveau nom" }, "joueur");

    expect(anonymous.status).toBe(401);
    expect(player.status).toBe(403);
    expect(applyClubPatch).not.toHaveBeenCalled();
  });

  it("modifie le profil du club de la session et renvoie la fiche à jour", async () => {
    const response = await patch({ name: "  Nouveau nom  ", foundedOn: "1999-01-02" });

    expect(response.status).toBe(200);
    expect(applyClubPatch).toHaveBeenCalledWith("u1", {
      name: "Nouveau nom",
      foundedOn: "1999-01-02",
    });
    expect(response.body.club).toMatchObject({
      contactEmail: "club@exemple.fr",
      foundedOn: "1998-05-01",
    });
  });

  it("ignore l'identifiant, le statut et le propriétaire envoyés dans le corps", async () => {
    await patch({
      name: "Nouveau nom",
      id: "autre-club",
      userId: "autre-user",
      verificationStatus: "verifie",
    });

    expect(applyClubPatch).toHaveBeenCalledWith("u1", { name: "Nouveau nom" });
  });

  it("permet d'effacer la date de création", async () => {
    await patch({ foundedOn: null });

    expect(applyClubPatch).toHaveBeenCalledWith("u1", { foundedOn: null });
  });

  it.each<[Record<string, unknown>, string]>([
    [{}, "aucune modification"],
    [{ name: "A" }, "nom trop court"],
    [{ ffhbNumber: "12" }, "numéro FFHB invalide"],
    [{ contactEmail: "pas-un-email" }, "email invalide"],
    [{ foundedOn: "2999-01-01" }, "date dans le futur"],
    [{ foundedOn: "01/05/1998" }, "format de date invalide"],
  ])("refuse %j (%s) avec un 400", async (body) => {
    const response = await patch(body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(applyClubPatch).not.toHaveBeenCalled();
  });

  it("renvoie le statut en attente après un changement de numéro FFHB", async () => {
    vi.mocked(findOwnClub).mockResolvedValue({ ...club, verificationStatus: "en_attente" });

    const response = await patch({ ffhbNumber: "7654321" });

    expect(response.status).toBe(200);
    expect(response.body.club.verificationStatus).toBe("en_attente");
  });

  it("refuse un numéro FFHB déjà utilisé par un autre club", async () => {
    vi.mocked(applyClubPatch).mockRejectedValue(
      Object.assign(new Error("doublon"), { code: "23505", constraint: "clubs_ffhb_number_key" }),
    );

    const response = await patch({ ffhbNumber: "7654321" });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("FFHB_ALREADY_USED");
  });

  it("refuse la modification d'un club suspendu", async () => {
    vi.mocked(applyClubPatch).mockResolvedValue({ kind: "suspended" });

    const response = await patch({ name: "Nouveau nom" });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe("CLUB_SUSPENDED");
  });

  it("renvoie 404 à un compte club sans club", async () => {
    vi.mocked(applyClubPatch).mockResolvedValue({ kind: "not_found" });

    const response = await patch({ name: "Nouveau nom" });

    expect(response.status).toBe(404);
    expect(response.body.code).toBe("CLUB_NOT_FOUND");
  });
});
