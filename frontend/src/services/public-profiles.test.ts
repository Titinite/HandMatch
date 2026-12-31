import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/services/api";
import type { PublicProfile } from "@/types/public-profile";

import { getPublicProfile } from "./public-profiles";

vi.mock("@/services/api", () => ({ api: { get: vi.fn() } }));

const profile: PublicProfile = {
  slug: "karim-000001",
  firstName: "Karim",
  role: "joueur",
  age: 28,
  dateOfBirth: "1998-03-12",
  city: "Bordeaux",
  distanceKm: 12,
  mobilityKm: 25,
  positions: ["gardien"],
  soughtLevels: ["regionale_1"],
  isAvailable: true,
  about: null,
  photoUrl: null,
  phoneMasked: "06 •• •• •• 01",
  career: [],
};

beforeEach(() => {
  vi.mocked(api.get).mockReset();
});

describe("getPublicProfile", () => {
  it("lit la fiche par son slug et transmet le signal d'annulation", async () => {
    vi.mocked(api.get).mockResolvedValue({ profile });
    const controller = new AbortController();

    const result = await getPublicProfile("karim-000001", controller.signal);

    expect(api.get).toHaveBeenCalledWith("/profiles/karim-000001", controller.signal);
    expect(result).toEqual(profile);
  });

  it("encode le slug dans l'URL", async () => {
    vi.mocked(api.get).mockResolvedValue({ profile });

    await getPublicProfile("a/b?c");

    expect(api.get).toHaveBeenCalledWith("/profiles/a%2Fb%3Fc", undefined);
  });
});
