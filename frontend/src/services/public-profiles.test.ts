import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/services/api";
import type { PublicProfile } from "@/types/public-profile";

import { getPublicProfile, listPublicProfiles } from "./public-profiles";

vi.mock("@/services/api", () => ({ api: { get: vi.fn() } }));

const profile: PublicProfile = {
  functions: [],
  otherFunctionLabel: null,
  ageCategories: [],
  availabilitySlots: [],
  qualifications: [],
  slug: "karim-000001",
  firstName: "Karim",
  role: "joueur",
  gender: "masculin",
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

describe("listPublicProfiles", () => {
  const list = {
    profiles: [],
    pagination: { page: 1, pageSize: 12, total: 0, totalPages: 0 },
  };

  it("n'envoie que la page quand aucun filtre n'est renseigné", async () => {
    vi.mocked(api.get).mockResolvedValue(list);
    const controller = new AbortController();

    const result = await listPublicProfiles(
      { page: 1, role: "", availableOnly: false },
      controller.signal,
    );

    expect(api.get).toHaveBeenCalledWith("/profiles?page=1", controller.signal);
    expect(result).toEqual(list);
  });

  it("envoie le type, la disponibilité et la page", async () => {
    vi.mocked(api.get).mockResolvedValue(list);

    await listPublicProfiles({ page: 3, role: "entraineur", availableOnly: true });

    expect(api.get).toHaveBeenCalledWith(
      "/profiles?page=3&role=entraineur&available=true",
      undefined,
    );
  });
});
