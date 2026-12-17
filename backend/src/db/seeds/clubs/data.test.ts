import { describe, expect, it } from "vitest";

import { CLUB_GENDER_CODES, CLUB_LEVEL_CODES } from "../../../domain/club-levels.js";
import { VERIFICATION_STATUSES } from "../../../domain/club-status.js";
import { FAKE_FFHB_PREFIX, SEED_CLUBS } from "./data.js";

describe("SEED_CLUBS", () => {
  it("compte une dizaine de clubs", () => {
    expect(SEED_CLUBS.length).toBeGreaterThanOrEqual(10);
  });

  it("couvre tous les statuts de vérification", () => {
    const statuses = new Set(SEED_CLUBS.map((club) => club.status));

    expect([...statuses].sort()).toEqual([...VERIFICATION_STATUSES].sort());
  });

  it("n'utilise que des numéros FFHB factices, au bon format et uniques", () => {
    const numbers = SEED_CLUBS.map((club) => club.ffhbNumber);

    for (const number of numbers) {
      expect(number).toMatch(/^\d{7}$/);
      expect(number.startsWith(FAKE_FFHB_PREFIX)).toBe(true);
    }
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("donne à chaque club un compte et un nom uniques, sur le domaine de test", () => {
    const emails = SEED_CLUBS.map((club) => club.email);
    const names = SEED_CLUBS.map((club) => club.name);

    expect(emails.every((email) => email.endsWith("@handmatch.test"))).toBe(true);
    expect(new Set(emails).size).toBe(emails.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it("rattache un club au compte club du seed de base", () => {
    expect(SEED_CLUBS.some((club) => club.email === "club@handmatch.test")).toBe(true);
  });

  it("donne un motif aux clubs refusés et suspendus", () => {
    const needNote = SEED_CLUBS.filter(
      (club) => club.status === "refuse" || club.status === "suspendu",
    );

    expect(needNote.length).toBeGreaterThan(0);
    expect(needNote.every((club) => (club.note ?? "").trim() !== "")).toBe(true);
  });

  it("propose des demandes en attente proches de l'échéance et en retard", () => {
    const hours = SEED_CLUBS.filter((club) => club.status === "en_attente").map(
      (club) => club.requestedHoursAgo,
    );

    expect(hours.some((value) => value >= 36 && value < 48)).toBe(true);
    expect(hours.some((value) => value >= 48)).toBe(true);
  });

  it("définit des équipes valides, sans doublon, avec au moins une équipe par club", () => {
    for (const club of SEED_CLUBS) {
      expect(club.teams.length).toBeGreaterThan(0);
      const keys = club.teams.map(([level, gender]) => `${level}:${gender}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const [level, gender] of club.teams) {
        expect(CLUB_LEVEL_CODES).toContain(level);
        expect(CLUB_GENDER_CODES).toContain(gender);
      }
    }
  });

  it("a des dates de création passées", () => {
    const today = new Date().toISOString().slice(0, 10);

    expect(SEED_CLUBS.every((club) => club.foundedOn <= today)).toBe(true);
  });
});
