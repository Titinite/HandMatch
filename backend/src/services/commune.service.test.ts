import { beforeEach, describe, expect, it, vi } from "vitest";

import { findCommuneById } from "../repositories/commune.repository.js";
import { AppError } from "../utils/app-error.js";
import { requireCommune } from "./commune.service.js";

vi.mock("../repositories/commune.repository.js", () => ({
  findCommuneById: vi.fn(),
  searchCommunesByName: vi.fn(),
  searchCommunesByPostalCode: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(findCommuneById).mockReset();
});

describe("requireCommune", () => {
  it("renvoie la commune du référentiel", async () => {
    vi.mocked(findCommuneById).mockResolvedValue({ id: "m1", name: "Bordeaux" });

    await expect(requireCommune("m1")).resolves.toEqual({ id: "m1", name: "Bordeaux" });
  });

  it("lève une erreur de validation sur le champ communeId si elle est inconnue", async () => {
    vi.mocked(findCommuneById).mockResolvedValue(null);

    const error = await requireCommune("inconnue").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      details: [{ field: "communeId", message: "Commune inconnue" }],
    });
  });
});
