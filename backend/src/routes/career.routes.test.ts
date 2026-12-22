import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { Role } from "../domain/roles.js";
import type { CareerEntry } from "../repositories/career.repository.js";
import {
  createCareerEntry,
  deleteCareerEntry,
  listCareerEntries,
  updateCareerEntry,
} from "../repositories/career.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/career.repository.js", () => ({
  listCareerEntries: vi.fn(),
  createCareerEntry: vi.fn(),
  updateCareerEntry: vi.fn(),
  deleteCareerEntry: vi.fn(),
}));

const ENTRY_ID = "3f0d6a52-8d7b-4b34-9a3e-3b1d8f6f2a10";
const ENTRY: CareerEntry = { id: ENTRY_ID, clubName: "AS Elbeuf", startYear: 2023, endYear: 2026 };
const VALID = { clubName: "AS Elbeuf", startYear: 2023, endYear: 2026 };

async function cookie(role: Role = "joueur"): Promise<string> {
  return `handmatch_session=${await signSession({ userId: "u1", role })}`;
}

async function call(
  method: "get" | "post" | "put" | "delete",
  path: string,
  options: { body?: Record<string, unknown>; role?: Role | null } = {},
) {
  const req = request(createApp())[method](`/api/v1/profiles/me/career${path}`);
  if (options.role !== null) {
    void req.set("Cookie", await cookie(options.role ?? "joueur"));
  }
  return options.body ? req.send(options.body) : req;
}

beforeEach(() => {
  // « Aujourd'hui » : 22/12/2026, donc 2027 est la dernière année acceptée.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T12:00:00Z"));
  vi.mocked(listCareerEntries).mockReset().mockResolvedValue([ENTRY]);
  vi.mocked(createCareerEntry).mockReset().mockResolvedValue(ENTRY);
  vi.mocked(updateCareerEntry).mockReset().mockResolvedValue(ENTRY);
  vi.mocked(deleteCareerEntry).mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("accès à la carrière", () => {
  const routes = [
    ["get", ""],
    ["post", ""],
    ["put", `/${ENTRY_ID}`],
    ["delete", `/${ENTRY_ID}`],
  ] as const;

  it.each(routes)("%s %s exige une session", async (method, path) => {
    const response = await call(method, path, { role: null, body: VALID });

    expect(response.status).toBe(401);
  });

  it.each(
    routes.flatMap(([method, path]) =>
      (["club", "admin", "parent"] as const).map((role) => [method, path, role] as const),
    ),
  )("%s %s est refusé au rôle %s", async (method, path, role) => {
    const response = await call(method, path, { role, body: VALID });

    expect(response.status).toBe(403);
  });

  it.each(["joueur", "entraineur", "benevole"] as const)(
    "le rôle %s peut lister sa carrière",
    async (role) => {
      const response = await call("get", "", { role });

      expect(response.status).toBe(200);
    },
  );
});

describe("GET /profiles/me/career", () => {
  it("renvoie les entrées du compte de la session", async () => {
    const response = await call("get", "");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ entries: [ENTRY] });
    expect(listCareerEntries).toHaveBeenCalledWith("u1");
  });

  it("renvoie 404 PROFILE_NOT_FOUND sans profil", async () => {
    vi.mocked(listCareerEntries).mockResolvedValue(null);

    const response = await call("get", "");

    expect(response.status).toBe(404);
    expect((response.body as { code: string }).code).toBe("PROFILE_NOT_FOUND");
  });
});

describe("POST /profiles/me/career", () => {
  it("crée une entrée pour le compte de la session", async () => {
    const response = await call("post", "", { body: { ...VALID, clubName: "  AS Elbeuf  " } });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ entry: ENTRY });
    expect(createCareerEntry).toHaveBeenCalledWith("u1", VALID, 20);
  });

  it.each([{ endYear: null }, {}])(
    "traite une fin absente ou nulle comme « en cours » (%j)",
    async (end) => {
      await call("post", "", { body: { clubName: "AS Elbeuf", startYear: 2023, ...end } });

      expect(createCareerEntry).toHaveBeenCalledWith(
        "u1",
        { clubName: "AS Elbeuf", startYear: 2023, endYear: null },
        20,
      );
    },
  );

  it("accepte l'année suivante comme début ou comme fin", async () => {
    const response = await call("post", "", {
      body: { clubName: "AS Elbeuf", startYear: 2027, endYear: 2027 },
    });

    expect(response.status).toBe(201);
  });

  it("ignore un identifiant de profil ou de compte envoyé", async () => {
    await call("post", "", {
      body: { ...VALID, profileId: "autre", userId: "autre", id: "autre" },
    });

    expect(createCareerEntry).toHaveBeenCalledWith("u1", VALID, 20);
  });

  it.each([
    ["nom vide", { ...VALID, clubName: "   " }, "clubName"],
    ["nom trop long", { ...VALID, clubName: "a".repeat(101) }, "clubName"],
    ["nom avec caractère de contrôle", { ...VALID, clubName: "AS\u0000Elbeuf" }, "clubName"],
    ["nom absent", { startYear: 2023 }, "clubName"],
    ["début absent", { clubName: "AS Elbeuf" }, "startYear"],
    ["début trop ancien", { ...VALID, startYear: 1949 }, "startYear"],
    ["début dans trop longtemps", { ...VALID, startYear: 2028, endYear: null }, "startYear"],
    ["début en texte", { ...VALID, startYear: "2023" }, "startYear"],
    ["début décimal", { ...VALID, startYear: 2023.5 }, "startYear"],
    ["fin avant le début", { ...VALID, startYear: 2024, endYear: 2023 }, "endYear"],
    ["fin dans trop longtemps", { ...VALID, endYear: 2028 }, "endYear"],
    ["fin en texte", { ...VALID, endYear: "2026" }, "endYear"],
  ])("refuse : %s", async (_label, body, field) => {
    const response = await call("post", "", { body });

    expect(response.status).toBe(400);
    expect((response.body as { code: string }).code).toBe("VALIDATION_ERROR");
    const fields = (response.body as { details: { field: string }[] }).details.map((d) => d.field);
    expect(fields).toContain(field);
    expect(createCareerEntry).not.toHaveBeenCalled();
  });

  it("répond 409 CAREER_LIMIT_REACHED au plafond", async () => {
    vi.mocked(createCareerEntry).mockResolvedValue("limit_reached");

    const response = await call("post", "", { body: VALID });

    expect(response.status).toBe(409);
    expect((response.body as { code: string }).code).toBe("CAREER_LIMIT_REACHED");
  });

  it("répond 404 PROFILE_NOT_FOUND sans profil", async () => {
    vi.mocked(createCareerEntry).mockResolvedValue("not_found");

    const response = await call("post", "", { body: VALID });

    expect(response.status).toBe(404);
    expect((response.body as { code: string }).code).toBe("PROFILE_NOT_FOUND");
  });
});

describe("PUT /profiles/me/career/:id", () => {
  it("remplace l'entrée du compte de la session", async () => {
    const response = await call("put", `/${ENTRY_ID}`, { body: VALID });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ entry: ENTRY });
    expect(updateCareerEntry).toHaveBeenCalledWith("u1", ENTRY_ID, VALID);
  });

  it("répond 404 pour une entrée inconnue ou appartenant à un autre compte", async () => {
    vi.mocked(updateCareerEntry).mockResolvedValue(null);

    const response = await call("put", `/${ENTRY_ID}`, { body: VALID });

    expect(response.status).toBe(404);
    expect((response.body as { code: string }).code).toBe("CAREER_ENTRY_NOT_FOUND");
  });

  it("refuse un identifiant qui n'est pas un UUID", async () => {
    const response = await call("put", "/abc", { body: VALID });

    expect(response.status).toBe(400);
    expect(updateCareerEntry).not.toHaveBeenCalled();
  });

  it("valide aussi les années", async () => {
    const response = await call("put", `/${ENTRY_ID}`, { body: { ...VALID, endYear: 2000 } });

    expect(response.status).toBe(400);
    expect(updateCareerEntry).not.toHaveBeenCalled();
  });
});

describe("DELETE /profiles/me/career/:id", () => {
  it("supprime l'entrée du compte de la session", async () => {
    const response = await call("delete", `/${ENTRY_ID}`);

    expect(response.status).toBe(204);
    expect(deleteCareerEntry).toHaveBeenCalledWith("u1", ENTRY_ID);
  });

  it("répond 404 pour une entrée inconnue ou appartenant à un autre compte", async () => {
    vi.mocked(deleteCareerEntry).mockResolvedValue(false);

    const response = await call("delete", `/${ENTRY_ID}`);

    expect(response.status).toBe(404);
    expect((response.body as { code: string }).code).toBe("CAREER_ENTRY_NOT_FOUND");
  });

  it("refuse un identifiant qui n'est pas un UUID", async () => {
    const response = await call("delete", "/abc");

    expect(response.status).toBe(400);
    expect(deleteCareerEntry).not.toHaveBeenCalled();
  });
});
