/** Âge à partir duquel une personne est majeure. */
export const ADULT_AGE = 18;
/** Dernier âge (inclus) pour lequel l'accord d'un parent ou tuteur est requis. */
export const PARENTAL_CONSENT_MAX_AGE = 15;
/** Âge maximal plausible pour une date de naissance. */
export const MAX_PLAUSIBLE_AGE = 100;

const PARIS_TIMEZONE = "Europe/Paris";
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Date du jour (AAAA-MM-JJ) à Paris : la règle de majorité suit le calendrier français. */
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

/**
 * Âge en années révolues. Un 29 février est fêté le 1er mars les années non bissextiles.
 * Les dates sont des chaînes AAAA-MM-JJ : aucun fuseau horaire n'entre en jeu.
 */
export function getAge(dateOfBirth: string, today: string = todayInParis()): number {
  const [birthYear, birthMonth, birthDay] = parseIsoDate(dateOfBirth);
  const [year, month, day] = parseIsoDate(today);
  const birthdayPassed = month > birthMonth || (month === birthMonth && day >= birthDay);
  return year - birthYear - (birthdayPassed ? 0 : 1);
}

/** Tout mineur (moins de 18 ans) a un profil à visibilité restreinte. */
export function isMinor(dateOfBirth: string, today: string = todayInParis()): boolean {
  return getAge(dateOfBirth, today) < ADULT_AGE;
}

/** L'accord d'un parent ou tuteur est requis jusqu'à 15 ans inclus. */
export function requiresParentalConsent(
  dateOfBirth: string,
  today: string = todayInParis(),
): boolean {
  return getAge(dateOfBirth, today) <= PARENTAL_CONSENT_MAX_AGE;
}

/** Le contact d'un mineur passe par son parent ou tuteur. */
export function requiresParentContact(
  dateOfBirth: string,
  today: string = todayInParis(),
): boolean {
  return isMinor(dateOfBirth, today);
}

/** Date de naissance possible : date réelle, strictement passée, au plus 100 ans. */
export function isPlausibleBirthDate(dateOfBirth: string, today: string = todayInParis()): boolean {
  return (
    isCalendarDate(dateOfBirth) &&
    dateOfBirth < today &&
    getAge(dateOfBirth, today) <= MAX_PLAUSIBLE_AGE
  );
}

/** Statuts légaux calculés à la lecture, jamais stockés ni fournis par le client. */
export function getAgeStatus(dateOfBirth: string, today: string = todayInParis()) {
  return {
    age: getAge(dateOfBirth, today),
    isMinor: isMinor(dateOfBirth, today),
    requiresParentalConsent: requiresParentalConsent(dateOfBirth, today),
    requiresParentContact: requiresParentContact(dateOfBirth, today),
  };
}
