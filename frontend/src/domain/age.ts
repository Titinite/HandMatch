/** Seuils légaux, identiques au backend (backend/src/domain/age.ts, ADR-0024). */
export const ADULT_AGE = 18;
export const PARENTAL_CONSENT_MAX_AGE = 15;
export const MAX_PLAUSIBLE_AGE = 100;

const PARIS_TIMEZONE = "Europe/Paris";
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Date du jour (AAAA-MM-JJ) à Paris. */
export function todayInParis(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PARIS_TIMEZONE }).format(now);
}

function parseIsoDate(date: string): [number, number, number] {
  const match = ISO_DATE.exec(date);
  if (!match) {
    throw new RangeError(`Date invalide, AAAA-MM-JJ attendu : ${date}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isCalendarDate(date: string): boolean {
  const match = ISO_DATE.exec(date);
  if (!match) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/** Âge en années révolues. Un 29 février est fêté le 1er mars les années non bissextiles. */
export function getAge(dateOfBirth: string, today: string = todayInParis()): number {
  const [birthYear, birthMonth, birthDay] = parseIsoDate(dateOfBirth);
  const [year, month, day] = parseIsoDate(today);
  const birthdayPassed = month > birthMonth || (month === birthMonth && day >= birthDay);
  return year - birthYear - (birthdayPassed ? 0 : 1);
}

/** Date de naissance possible : date réelle, strictement passée, au plus 100 ans. */
export function isPlausibleBirthDate(dateOfBirth: string, today: string = todayInParis()): boolean {
  return (
    isCalendarDate(dateOfBirth) &&
    dateOfBirth < today &&
    getAge(dateOfBirth, today) <= MAX_PLAUSIBLE_AGE
  );
}

/** Statuts légaux pour l'affichage. Le serveur reste la référence. */
export function getAgeStatus(dateOfBirth: string, today: string = todayInParis()) {
  const age = getAge(dateOfBirth, today);
  return {
    age,
    isMinor: age < ADULT_AGE,
    requiresParentalConsent: age <= PARENTAL_CONSENT_MAX_AGE,
    requiresParentContact: age < ADULT_AGE,
  };
}
