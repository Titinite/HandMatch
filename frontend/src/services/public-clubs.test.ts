import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/services/api";
import type { PublicClub } from "@/types/public-club";

import { getPublicClub } from "./public-clubs";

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
