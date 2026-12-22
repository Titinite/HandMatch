import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/services/api";
import type { PublicClub } from "@/types/public-club";

import { getPublicClub, listPublicClubs } from "./public-clubs";

vi.mock("@/services/api", () => ({ api: { get: vi.fn() } }));

const club: PublicClub = {
  slug: "as-exemple",
  name: "AS Exemple",
  city: "Bordeaux",
  region: "Nouvelle-Aquitaine",
  foundedOn: "1987-09-01",
  ffhbNumber: "9990001",
  logoUrl: null,
  teams: [],
  stats: { teamCount: 0, levelCount: 0, yearsOfExistence: 39, activeOffers: 0, members: 0 },
};

beforeEach(() => {
  vi.mocked(api.get).mockReset();
});

describe("getPublicClub", () => {
  it("lit la fiche par son slug et transmet le signal d'annulation", async () => {
    vi.mocked(api.get).mockResolvedValue({ club });
    const controller = new AbortController();

    const result = await getPublicClub("as-exemple", controller.signal);

    expect(api.get).toHaveBeenCalledWith("/clubs/as-exemple", controller.signal);
    expect(result).toEqual(club);
  });

  it("encode le slug dans l'URL", async () => {
    vi.mocked(api.get).mockResolvedValue({ club });

    await getPublicClub("a/b?c");

    expect(api.get).toHaveBeenCalledWith("/clubs/a%2Fb%3Fc", undefined);
  });
});

describe("listPublicClubs", () => {
  const list = {
    clubs: [],
    pagination: { page: 1, pageSize: 12, total: 0, totalPages: 0 },
  };

  it("n'envoie que la page quand aucun filtre n'est renseigné", async () => {
    vi.mocked(api.get).mockResolvedValue(list);

    const result = await listPublicClubs({ page: 1, name: "", city: "" });

    expect(api.get).toHaveBeenCalledWith("/clubs?page=1", undefined);
    expect(result).toEqual(list);
  });

  it("encode les filtres et transmet le signal d'annulation", async () => {
    vi.mocked(api.get).mockResolvedValue(list);
    const controller = new AbortController();

    await listPublicClubs({ page: 2, name: "Étoile Sud", city: "Bègles" }, controller.signal);

    expect(api.get).toHaveBeenCalledWith(
      "/clubs?page=2&name=%C3%89toile+Sud&city=B%C3%A8gles",
      controller.signal,
    );
  });
});
