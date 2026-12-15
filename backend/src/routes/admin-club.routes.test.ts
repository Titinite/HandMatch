import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import type { Role } from "../domain/roles.js";
import type { VerificationStatus } from "../domain/club-status.js";
import type { AdminClubDetail, AdminClubSummary } from "../repositories/admin-club.repository.js";
import {
  applyDecision,
  countClubsByStatus,
  findClubForReview,
  listClubsByStatus,
} from "../repositories/admin-club.repository.js";
import { signSession } from "../services/token.service.js";

vi.mock("../repositories/admin-club.repository.js", () => ({
  listClubsByStatus: vi.fn(),
  countClubsByStatus: vi.fn(),
  findClubForReview: vi.fn(),
  applyDecision: vi.fn(),
}));

const CLUB_ID = "5b0a3f1e-8f4a-4a53-9d0c-2f6f0e3a9c11";
const HOUR = 3_600_000;

async function cookie(role: Role): Promise<string> {
  return `handmatch_session=${await signSession({ userId: "a1", role })}`;
}

function summary(createdHoursAgo: number, name = "AS Exemple"): AdminClubSummary {
  return {
    id: CLUB_ID,
    name,
    city: "Bordeaux",
    ffhbNumber: "1234567",
    verificationStatus: "en_attente",
    requestedAt: new Date(Date.now() - createdHoursAgo * HOUR),
    createdAt: new Date(Date.now() - createdHoursAgo * HOUR),
  };
}

function detail(verificationStatus: VerificationStatus): AdminClubDetail {
  return {
    ...summary(5),
    verificationStatus,
    contactEmail: "club@exemple.fr",
    foundedOn: "1998-01-01",
    verificationNote: null,
    teams: [{ id: "t1", name: "U18", level: "u18", gender: "mixte" }],
    events: [],
  };
}

beforeEach(() => {
  vi.mocked(listClubsByStatus).mockReset();
  vi.mocked(countClubsByStatus).mockReset();
  vi.mocked(findClubForReview).mockReset();
  vi.mocked(applyDecision).mockReset();
});

describe("accès à la section administrateur", () => {
  const routes = [
    ["get", "/api/v1/admin/clubs"],
    ["get", "/api/v1/admin/clubs/stats"],
    ["get", `/api/v1/admin/clubs/${CLUB_ID}`],
    ["post", `/api/v1/admin/clubs/${CLUB_ID}/decision`],
  ] as const;

  it.each(routes)("%s %s renvoie 401 sans session", async (method, path) => {
    const response = await request(createApp())[method](path);

    expect(response.status).toBe(401);
  });

  it.each(["club", "joueur"] as const)("renvoie 403 au rôle %s", async (role) => {
    const response = await request(createApp())
      .get("/api/v1/admin/clubs")
      .set("Cookie", await cookie(role));

    expect(response.status).toBe(403);
    expect(listClubsByStatus).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/admin/clubs", () => {
  it("liste les clubs en attente avec leur niveau d'urgence", async () => {
    vi.mocked(listClubsByStatus).mockResolvedValue([
      summary(50, "Ancien"),
      summary(40, "Proche"),
      summary(2, "Récent"),
    ]);

    const response = await request(createApp())
      .get("/api/v1/admin/clubs")
      .set("Cookie", await cookie("admin"));

    expect(response.status).toBe(200);
    expect(listClubsByStatus).toHaveBeenCalledWith("en_attente");
    const body = response.body as { clubs: { urgency: string }[] };
    expect(body.clubs.map((club) => club.urgency)).toEqual(["overdue", "soon", "ok"]);
  });

  it("calcule l'urgence depuis la dernière demande, pas depuis l'inscription", async () => {
    vi.mocked(listClubsByStatus).mockResolvedValue([
      { ...summary(2, "Ancien club revérifié"), createdAt: new Date(Date.now() - 900 * HOUR) },
    ]);

    const response = await request(createApp())
      .get("/api/v1/admin/clubs")
      .set("Cookie", await cookie("admin"));

    expect(response.body.clubs[0].urgency).toBe("ok");
  });

  it("liste les clubs refusés à la demande, sans urgence", async () => {
    vi.mocked(listClubsByStatus).mockResolvedValue([
      { ...summary(200), verificationStatus: "refuse" },
    ]);

    const response = await request(createApp())
      .get("/api/v1/admin/clubs?status=refuse")
      .set("Cookie", await cookie("admin"));

    expect(listClubsByStatus).toHaveBeenCalledWith("refuse");
    expect(response.body.clubs[0].urgency).toBe("ok");
  });

  it("refuse un statut inconnu", async () => {
    const response = await request(createApp())
      .get("/api/v1/admin/clubs?status=verifie")
      .set("Cookie", await cookie("admin"));

    expect(response.status).toBe(400);
  });
});

describe("GET /api/v1/admin/clubs/stats", () => {
  it("renvoie le nombre de clubs par statut", async () => {
    vi.mocked(countClubsByStatus).mockResolvedValue({
      en_attente: 3,
      verifie: 8,
      refuse: 1,
      suspendu: 0,
    });

    const response = await request(createApp())
      .get("/api/v1/admin/clubs/stats")
      .set("Cookie", await cookie("admin"));

    expect(response.status).toBe(200);
    expect(response.body.counts).toEqual({ en_attente: 3, verifie: 8, refuse: 1, suspendu: 0 });
  });
});

describe("GET /api/v1/admin/clubs/:id", () => {
  it("renvoie la fiche de vérification", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(detail("en_attente"));

    const response = await request(createApp())
      .get(`/api/v1/admin/clubs/${CLUB_ID}`)
      .set("Cookie", await cookie("admin"));

    expect(response.status).toBe(200);
    expect(response.body.club).toMatchObject({
      name: "AS Exemple",
      ffhbNumber: "1234567",
      contactEmail: "club@exemple.fr",
    });
  });

  it("renvoie 404 pour un club inconnu et 400 pour un identifiant invalide", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(null);
    const app = createApp();
    const session = await cookie("admin");

    const unknown = await request(app).get(`/api/v1/admin/clubs/${CLUB_ID}`).set("Cookie", session);
    const invalid = await request(app)
      .get("/api/v1/admin/clubs/pas-un-uuid")
      .set("Cookie", session);

    expect(unknown.status).toBe(404);
    expect(invalid.status).toBe(400);
  });
});

describe("POST /api/v1/admin/clubs/:id/decision", () => {
  async function decide(body: Record<string, unknown>) {
    return request(createApp())
      .post(`/api/v1/admin/clubs/${CLUB_ID}/decision`)
      .set("Cookie", await cookie("admin"))
      .send(body);
  }

  it("valide un club en attente et trace l'administrateur", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(detail("en_attente"));
    vi.mocked(applyDecision).mockResolvedValue(true);

    const response = await decide({ decision: "verifie" });

    expect(response.status).toBe(200);
    expect(applyDecision).toHaveBeenCalledWith({
      clubId: CLUB_ID,
      adminId: "a1",
      decision: "verifie",
      note: null,
      expectedStatus: "en_attente",
    });
  });

  it("refuse un club avec un motif", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(detail("en_attente"));
    vi.mocked(applyDecision).mockResolvedValue(true);

    const response = await decide({ decision: "refuse", note: "  Numéro introuvable  " });

    expect(response.status).toBe(200);
    expect(applyDecision).toHaveBeenCalledWith(
      expect.objectContaining({ decision: "refuse", note: "Numéro introuvable" }),
    );
  });

  it.each([{}, { note: "" }, { note: "   " }])("refuse un refus sans motif (%j)", async (extra) => {
    const response = await decide({ decision: "refuse", ...extra });

    expect(response.status).toBe(400);
    expect(response.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "note" })]),
    );
    expect(applyDecision).not.toHaveBeenCalled();
  });

  it("ignore le motif d'une validation", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(detail("en_attente"));
    vi.mocked(applyDecision).mockResolvedValue(true);

    await decide({ decision: "verifie", note: "sans objet" });

    expect(applyDecision).toHaveBeenCalledWith(expect.objectContaining({ note: null }));
  });

  it("permet de revalider un club refusé", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(detail("refuse"));
    vi.mocked(applyDecision).mockResolvedValue(true);

    const response = await decide({ decision: "verifie" });

    expect(response.status).toBe(200);
    expect(applyDecision).toHaveBeenCalledWith(
      expect.objectContaining({ expectedStatus: "refuse" }),
    );
  });

  it.each<[VerificationStatus, string]>([
    ["verifie", "refuse"],
    ["verifie", "verifie"],
    ["refuse", "refuse"],
    ["suspendu", "verifie"],
  ])("refuse la transition %s puis %s avec un 409", async (current, decision) => {
    vi.mocked(findClubForReview).mockResolvedValue(detail(current));

    const response = await decide({ decision, note: "motif" });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("DECISION_NOT_ALLOWED");
    expect(applyDecision).not.toHaveBeenCalled();
  });

  it("renvoie 409 si le statut a changé entre la lecture et l'écriture", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(detail("en_attente"));
    vi.mocked(applyDecision).mockResolvedValue(false);

    const response = await decide({ decision: "verifie" });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("CLUB_STATUS_CHANGED");
  });

  it("renvoie 404 pour un club inconnu et 400 pour une décision invalide", async () => {
    vi.mocked(findClubForReview).mockResolvedValue(null);

    expect((await decide({ decision: "verifie" })).status).toBe(404);
    expect((await decide({ decision: "suspendu" })).status).toBe(400);
  });
});
