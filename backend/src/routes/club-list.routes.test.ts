import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { ClubListItem } from "../repositories/club-list.repository.js";
import { findPublicClubs } from "../repositories/club-list.repository.js";

vi.mock("../repositories/club-list.repository.js", () => ({ findPublicClubs: vi.fn() }));

const garonne: ClubListItem = {
  slug: "handball-club-garonne",
  name: "Handball Club Garonne",
  city: "Bordeaux",
  levels: ["u18", "regionale_1", "inconnu"],
};

async function list(query = "") {
  return request(createApp()).get(`/api/v1/clubs${query}`);
}

function lastFilters() {
  return vi.mocked(findPublicClubs).mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.mocked(findPublicClubs)
    .mockReset()
    .mockResolvedValue({ items: [garonne], total: 1 });
});

describe("GET /api/v1/clubs", () => {
  it("renvoie la première page par défaut, sans session", async () => {
    const response = await list();

    expect(response.status).toBe(200);
    expect(lastFilters()).toEqual({ name: null, city: null, limit: 12, offset: 0 });
    expect(response.body).toEqual({
      clubs: [
        {
          slug: "handball-club-garonne",
          name: "Handball Club Garonne",
          city: "Bordeaux",
          logoUrl: null,
          levels: ["regionale_1", "u18"],
        },
      ],
      pagination: { page: 1, pageSize: 12, total: 1, totalPages: 1 },
    });
  });

  it("ne renvoie aucune donnée interne", async () => {
    const body = JSON.stringify((await list()).body);

    expect(body).not.toMatch(/"id"|userId|contactEmail|ffhb|verification|password/i);
  });

  it("calcule le décalage et le nombre de pages", async () => {
    vi.mocked(findPublicClubs).mockResolvedValue({ items: [], total: 45 });

    const response = await list("?page=3&pageSize=10");

    expect(lastFilters()).toMatchObject({ limit: 10, offset: 20 });
    expect(response.body).toMatchObject({
      pagination: { page: 3, pageSize: 10, total: 45, totalPages: 5 },
    });
  });

  it("renvoie une liste vide et zéro page sans résultat", async () => {
    vi.mocked(findPublicClubs).mockResolvedValue({ items: [], total: 0 });

    const response = await list("?name=zzz");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      clubs: [],
      pagination: { total: 0, totalPages: 0 },
    });
  });

  it("répond 200 pour une page au-delà de la dernière", async () => {
    vi.mocked(findPublicClubs).mockResolvedValue({ items: [], total: 5 });

    const response = await list("?page=9");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ clubs: [] });
  });

  it("normalise le nom et la ville : casse, accents et ponctuation", async () => {
    await list(
      `?name=${encodeURIComponent("  L'ÉTOILE  ")}&city=${encodeURIComponent("Saint-Médard")}`,
    );

    expect(lastFilters()).toMatchObject({ name: "l etoile", city: "saint medard" });
  });

  it.each(["?name=", "?name=%20%20", "?name=!!!"])(
    "ignore une recherche vide (%s)",
    async (query) => {
      await list(query);

      expect(lastFilters()).toMatchObject({ name: null });
    },
  );

  it.each([
    "?pageSize=51",
    "?pageSize=1000000",
    "?pageSize=0",
    "?pageSize=-1",
    "?pageSize=abc",
    "?page=0",
    "?page=-2",
    "?page=1.5",
    "?page=1001",
    "?page=1&page=2",
    `?name=${"a".repeat(61)}`,
  ])("refuse %s avec une erreur de validation", async (query) => {
    const response = await list(query);

    expect(response.status).toBe(400);
    expect((response.body as { code: string }).code).toBe("VALIDATION_ERROR");
    expect(findPublicClubs).not.toHaveBeenCalled();
  });

  it("accepte la taille de page maximale", async () => {
    const response = await list("?pageSize=50");

    expect(response.status).toBe(200);
    expect(lastFilters()).toMatchObject({ limit: 50 });
  });

  it("laisse /clubs/me à la route du club connecté", async () => {
    const response = await request(createApp()).get("/api/v1/clubs/me");

    expect(response.status).toBe(401);
    expect(findPublicClubs).not.toHaveBeenCalled();
  });
});
