import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import {
  searchCommunesByName,
  searchCommunesByPostalCode,
} from "../repositories/commune.repository.js";

vi.mock("../repositories/commune.repository.js", () => ({
  searchCommunesByName: vi.fn(),
  searchCommunesByPostalCode: vi.fn(),
}));

const ROUEN = { id: "c1", name: "Rouen", postalCode: "76000" };

beforeEach(() => {
  vi.mocked(searchCommunesByName).mockReset().mockResolvedValue([ROUEN]);
  vi.mocked(searchCommunesByPostalCode).mockReset().mockResolvedValue([ROUEN]);
});

describe("GET /api/v1/communes", () => {
  it("cherche par début de nom, sans accents ni casse", async () => {
    const response = await request(createApp()).get("/api/v1/communes").query({ q: "  RoUé " });

    expect(response.status).toBe(200);
    expect(searchCommunesByName).toHaveBeenCalledWith("roue", 10);
    expect(searchCommunesByPostalCode).not.toHaveBeenCalled();
  });

  it("cherche par début de code postal quand la saisie est numérique", async () => {
    await request(createApp()).get("/api/v1/communes").query({ q: "76 000" });

    expect(searchCommunesByPostalCode).toHaveBeenCalledWith("76000", 10);
    expect(searchCommunesByName).not.toHaveBeenCalled();
  });

  it("renvoie un libellé d'affichage et jamais de coordonnées", async () => {
    const response = await request(createApp()).get("/api/v1/communes").query({ q: "Rouen" });

    expect(response.body).toEqual({
      communes: [{ id: "c1", name: "Rouen", postalCode: "76000", label: "Rouen (76000)" }],
    });
  });

  it("n'affiche que le nom d'une commune sans code postal", async () => {
    vi.mocked(searchCommunesByName).mockResolvedValue([
      { id: "c2", name: "Quelquepart", postalCode: null },
    ]);

    const response = await request(createApp()).get("/api/v1/communes").query({ q: "quel" });

    expect((response.body as { communes: { label: string }[] }).communes[0]?.label).toBe(
      "Quelquepart",
    );
  });

  it("est public : aucune session n'est requise", async () => {
    const response = await request(createApp()).get("/api/v1/communes").query({ q: "ro" });

    expect(response.status).toBe(200);
  });

  it.each([undefined, "", "a", " a ", "x".repeat(61)])("refuse la recherche « %s »", async (q) => {
    const response = await request(createApp()).get("/api/v1/communes").query({ q });

    expect(response.status).toBe(400);
    expect((response.body as { code: string }).code).toBe("VALIDATION_ERROR");
  });

  it("renvoie une liste vide quand la saisie ne contient que de la ponctuation", async () => {
    const response = await request(createApp()).get("/api/v1/communes").query({ q: "--" });

    expect(response.status).toBe(200);
    expect((response.body as { communes: unknown[] }).communes).toEqual([]);
  });
});
