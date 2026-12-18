import { z } from "zod";

import { normalizeSearchText } from "../../domain/communes.js";

const INSEE_CODE = /^([0-9]{5}|2[AB][0-9]{3})$/;
const POSTAL_CODE = /^[0-9]{5}$/;

// Format de l'API Géo : le centre est un point GeoJSON [longitude, latitude].
const sourceCommuneSchema = z.object({
  nom: z.string().trim().min(1),
  code: z.string().regex(INSEE_CODE),
  codesPostaux: z.array(z.string()).default([]),
  centre: z.object({
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
  population: z.number().int().min(0).optional(),
});

interface ParsedCommune {
  inseeCode: string;
  name: string;
  searchName: string;
  latitude: number;
  longitude: number;
  population: number;
  postalCodes: string[];
}

export interface ParsedCommunes {
  communes: ParsedCommune[];
  /** Entrées de la source inutilisables (sans centre, code invalide...). */
  ignored: number;
}

/** Valide et convertit la réponse de l'API Géo. Une commune invalide est ignorée, pas fatale. */
export function parseCommunes(payload: unknown): ParsedCommunes {
  if (!Array.isArray(payload)) {
    throw new TypeError("Format inattendu : un tableau de communes est attendu.");
  }

  const items: unknown[] = payload;
  const byInseeCode = new Map<string, ParsedCommune>();
  let ignored = 0;

  for (const item of items) {
    const result = sourceCommuneSchema.safeParse(item);
    if (!result.success) {
      ignored += 1;
      continue;
    }

    const { nom, code, codesPostaux, centre, population } = result.data;
    const [longitude, latitude] = centre.coordinates;
    byInseeCode.set(code, {
      inseeCode: code,
      name: nom,
      searchName: normalizeSearchText(nom),
      latitude,
      longitude,
      population: population ?? 0,
      postalCodes: [...new Set(codesPostaux.filter((postalCode) => POSTAL_CODE.test(postalCode)))],
    });
  }

  return { communes: [...byInseeCode.values()], ignored };
}
