import { describe, expect, it } from "vitest";

import { parseCommunes } from "./parse.js";

const bordeaux = {
  nom: "Bordeaux",
  code: "33063",
  codesPostaux: ["33000", "33100", "33200"],
  centre: { type: "Point", coordinates: [-0.5792, 44.8378] },
  population: 260958,
};

describe("parseCommunes", () => {
  it("convertit une commune de l'API Géo (longitude puis latitude)", () => {
    const { communes, ignored } = parseCommunes([bordeaux]);

    expect(ignored).toBe(0);
    expect(communes).toEqual([
      {
        inseeCode: "33063",
        name: "Bordeaux",
        searchName: "bordeaux",
        latitude: 44.8378,
        longitude: -0.5792,
        population: 260958,
        postalCodes: ["33000", "33100", "33200"],
      },
    ]);
  });

  it("accepte les codes INSEE corses et une population absente", () => {
    const { communes } = parseCommunes([
      { ...bordeaux, nom: "Ajaccio", code: "2A004", population: undefined },
    ]);

    expect(communes[0]).toMatchObject({ inseeCode: "2A004", population: 0 });
  });

  it("ignore les communes sans centre, au code invalide ou sans nom", () => {
    const { communes, ignored } = parseCommunes([
      bordeaux,
      { ...bordeaux, code: "33064", centre: undefined },
      { ...bordeaux, code: "ABC" },
      { ...bordeaux, code: "33065", nom: " " },
      { ...bordeaux, code: "33066", centre: { coordinates: [0, 95] } },
      "n'importe quoi",
    ]);

    expect(communes).toHaveLength(1);
    expect(ignored).toBe(5);
  });

  it("écarte les codes postaux invalides et les doublons", () => {
    const { communes } = parseCommunes([
      { ...bordeaux, codesPostaux: ["33000", "33000", "3300", "abcde"] },
    ]);

    expect(communes[0]?.postalCodes).toEqual(["33000"]);
  });

  it("ne garde qu'une entrée par code INSEE", () => {
    const { communes } = parseCommunes([bordeaux, { ...bordeaux, nom: "Bordeaux bis" }]);

    expect(communes).toHaveLength(1);
  });

  it("refuse une réponse qui n'est pas un tableau", () => {
    expect(() => parseCommunes({ message: "erreur" })).toThrow(TypeError);
  });
});
