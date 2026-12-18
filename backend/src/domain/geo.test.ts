import { describe, expect, it } from "vitest";

import type { GeoPoint } from "./geo.js";
import { approximateLocation, haversineKm, roundDistanceKm } from "./geo.js";

const BORDEAUX = { latitude: 44.8378, longitude: -0.5792 };
const MERIGNAC = { latitude: 44.8386, longitude: -0.6436 };
const PARIS = { latitude: 48.8566, longitude: 2.3522 };
const ROUEN = { latitude: 49.4432, longitude: 1.0993 };
const SOTTEVILLE = { latitude: 49.4101, longitude: 1.0903 };

describe("haversineKm", () => {
  it("vaut 0 pour un même point", () => {
    expect(haversineKm(BORDEAUX, BORDEAUX)).toBe(0);
  });

  it("est symétrique", () => {
    expect(haversineKm(BORDEAUX, PARIS)).toBeCloseTo(haversineKm(PARIS, BORDEAUX), 9);
  });

  it.each<[string, GeoPoint, GeoPoint, number, number]>([
    ["Bordeaux - Mérignac", BORDEAUX, MERIGNAC, 4.5, 5.6],
    ["Rouen - Sotteville-lès-Rouen", ROUEN, SOTTEVILLE, 3, 4.5],
    ["Bordeaux - Paris", BORDEAUX, PARIS, 495, 505],
  ])("%s : ordre de grandeur cohérent", (_label, from, to, min, max) => {
    const distance = haversineKm(from, to);

    expect(distance).toBeGreaterThan(min);
    expect(distance).toBeLessThan(max);
  });
});

describe("roundDistanceKm", () => {
  it.each([
    [0.4, 0],
    [4.6, 5],
    [12.5, 13],
  ])("%s km devient %s km", (distance, expected) => {
    expect(roundDistanceKm(distance)).toBe(expected);
  });
});

describe("approximateLocation", () => {
  it("est déterministe", () => {
    expect(approximateLocation(BORDEAUX, 10)).toEqual(approximateLocation(BORDEAUX, 10));
  });

  it.each([5, 10, 20])("déplace un point de moins de 0,75 maille (maille de %s km)", (grid) => {
    for (const point of [BORDEAUX, MERIGNAC, PARIS, ROUEN, SOTTEVILLE]) {
      expect(haversineKm(point, approximateLocation(point, grid))).toBeLessThan(grid * 0.75);
    }
  });

  it("est stable : approximer un point déjà approximé ne le change pas", () => {
    const once = approximateLocation(BORDEAUX, 10);
    const twice = approximateLocation(once, 10);

    expect(twice.latitude).toBeCloseTo(once.latitude, 9);
    expect(twice.longitude).toBeCloseTo(once.longitude, 9);
  });

  it("ne révèle que la maille : deux points proches donnent le même résultat", () => {
    const center = approximateLocation(BORDEAUX, 10);
    const nearby = { latitude: center.latitude + 0.01, longitude: center.longitude + 0.01 };

    expect(approximateLocation(nearby, 10)).toEqual(center);
  });

  it("refuse une maille nulle ou négative", () => {
    expect(() => approximateLocation(BORDEAUX, 0)).toThrow(RangeError);
    expect(() => approximateLocation(BORDEAUX, -5)).toThrow(RangeError);
  });
});
