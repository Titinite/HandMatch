import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/services/api";

import { searchCommunes } from "./communes";

vi.mock("@/services/api", () => ({ api: { get: vi.fn() } }));

beforeEach(() => {
  vi.mocked(api.get).mockReset();
});

describe("searchCommunes", () => {
  it("encode la saisie et transmet le signal d'annulation", async () => {
    const suggestion = { id: "m1", name: "Rouen", postalCode: "76000", label: "Rouen (76000)" };
    vi.mocked(api.get).mockResolvedValue({ communes: [suggestion] });
    const controller = new AbortController();

    const result = await searchCommunes("Saint-Étienne", controller.signal);

    expect(api.get).toHaveBeenCalledWith("/communes?q=Saint-%C3%89tienne", controller.signal);
    expect(result).toEqual([suggestion]);
  });
});
