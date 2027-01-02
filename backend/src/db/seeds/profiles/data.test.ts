import { describe, expect, it } from "vitest";

import { getAgeStatus, isPlausibleBirthDate } from "../../../domain/age.js";
import { CLUB_LEVEL_CODES } from "../../../domain/club-levels.js";
import { normalizeFrenchMobile } from "../../../domain/phone.js";
import { PROFILE_GENDER_CODES } from "../../../domain/profile-gender.js";
import {
  AGE_CATEGORY_CODES,
  AVAILABILITY_SLOT_CODES,
  OTHER_FUNCTION,
  QUALIFICATIONS_MAX,
  STAFF_FUNCTION_CODES,
} from "../../../domain/profile-staff.js";
import { POSITION_CODES } from "../../../domain/profile-positions.js";
import { buildProfileSlug } from "../../../domain/profile-slug.js";
import { FAKE_PHONE_PREFIX, SEED_PROFILES } from "./data.js";

const CURRENT_YEAR = new Date().getFullYear();

describe("SEED_PROFILES", () => {
  it("compte une vingtaine de profils de chaque rôle à profil", () => {
    expect(SEED_PROFILES.length).toBeGreaterThanOrEqual(20);
    for (const role of ["joueur", "entraineur", "benevole"]) {
      expect(
        SEED_PROFILES.filter((profile) => profile.role === role).length,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("couvre les états utiles : indisponibles et incomplets", () => {
    expect(SEED_PROFILES.filter((profile) => !profile.isAvailable).length).toBeGreaterThanOrEqual(
      3,
    );
    expect(SEED_PROFILES.filter((profile) => profile.about === null).length).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("rattache les comptes de test de base à un profil du bon rôle", () => {
    for (const role of ["joueur", "entraineur", "benevole"]) {
      expect(
        SEED_PROFILES.find((profile) => profile.email === `${role}@handmatch.test`)?.role,
      ).toBe(role);
    }
  });

  it("n'utilise que des emails fictifs uniques sur le domaine de test", () => {
    const emails = SEED_PROFILES.map((profile) => profile.email);

    expect(new Set(emails).size).toBe(emails.length);
    for (const email of emails) {
      expect(email).toMatch(/^[a-z.]+@handmatch\.test$/);
    }
  });

  it("n'utilise que des téléphones fictifs, uniques et valides", () => {
    const phones = SEED_PROFILES.flatMap((profile) =>
      profile.phone === null ? [] : [profile.phone],
    );

    expect(new Set(phones).size).toBe(phones.length);
    for (const phone of phones) {
      expect(phone.startsWith(FAKE_PHONE_PREFIX)).toBe(true);
      expect(normalizeFrenchMobile(phone)).not.toBeNull();
    }
  });

  it("ne contient que des majeurs aux dates de naissance plausibles", () => {
    for (const profile of SEED_PROFILES) {
      expect(isPlausibleBirthDate(profile.dateOfBirth)).toBe(true);
      expect(getAgeStatus(profile.dateOfBirth).isMinor).toBe(false);
    }
  });

  it("respecte les limites de la base (mobilité, postes, niveaux, carrière)", () => {
    for (const profile of SEED_PROFILES) {
      expect(profile.mobilityKm).toBeGreaterThanOrEqual(0);
      expect(profile.mobilityKm).toBeLessThanOrEqual(200);
      expect(new Set(profile.positions).size).toBe(profile.positions.length);
      expect(new Set(profile.soughtLevels).size).toBe(profile.soughtLevels.length);
      for (const position of profile.positions) {
        expect(POSITION_CODES).toContain(position);
      }
      for (const level of profile.soughtLevels) {
        expect(CLUB_LEVEL_CODES).toContain(level);
      }
      for (const entry of profile.career) {
        expect(entry.from).toBeGreaterThanOrEqual(1950);
        expect(entry.to ?? CURRENT_YEAR).toBeGreaterThanOrEqual(entry.from);
        expect(entry.to ?? CURRENT_YEAR).toBeLessThanOrEqual(CURRENT_YEAR);
      }
    }
  });

  it("réserve les postes aux joueurs", () => {
    for (const profile of SEED_PROFILES.filter((candidate) => candidate.role !== "joueur")) {
      expect(profile.positions).toEqual([]);
    }
  });

  it("produit des slugs valides et distincts", () => {
    const slugs = SEED_PROFILES.map((profile, index) =>
      buildProfileSlug(profile.firstName, (index + 1).toString(16).padStart(6, "0")),
    );

    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
});

describe("SEED_PROFILES : genre", () => {
  it("donne à chaque profil un genre valide", () => {
    for (const profile of SEED_PROFILES) {
      expect(PROFILE_GENDER_CODES).toContain(profile.gender);
    }
  });

  it("couvre les trois valeurs", () => {
    const genders = new Set(SEED_PROFILES.map((profile) => profile.gender));

    expect([...genders].sort()).toEqual([...PROFILE_GENDER_CODES].sort());
  });
});

describe("SEED_PROFILES : champs d'encadrement", () => {
  it("réserve ces champs aux entraîneurs et aux bénévoles", () => {
    for (const profile of SEED_PROFILES.filter((candidate) => candidate.role === "joueur")) {
      expect(profile.staff).toBeUndefined();
    }
    expect(SEED_PROFILES.some((profile) => profile.staff !== undefined)).toBe(true);
  });

  it("respecte les listes et les limites de la base", () => {
    for (const { staff } of SEED_PROFILES) {
      if (!staff) {
        continue;
      }
      for (const [values, codes] of [
        [staff.functions, STAFF_FUNCTION_CODES],
        [staff.ageCategories, AGE_CATEGORY_CODES],
        [staff.availabilitySlots, AVAILABILITY_SLOT_CODES],
      ] as const) {
        expect(new Set(values).size).toBe(values.length);
        for (const value of values) {
          expect<readonly string[]>(codes).toContain(value);
        }
      }
      expect(staff.qualifications.length).toBeLessThanOrEqual(QUALIFICATIONS_MAX);
      for (const qualification of staff.qualifications) {
        expect(qualification.title.length).toBeGreaterThan(0);
        expect(qualification.title.length).toBeLessThanOrEqual(100);
      }
    }
  });

  it("donne un libellé si, et seulement si, la fonction « autre » est choisie", () => {
    for (const { staff } of SEED_PROFILES) {
      if (staff) {
        expect(staff.otherFunctionLabel !== undefined).toBe(
          staff.functions.includes(OTHER_FUNCTION),
        );
      }
    }
  });
});
