const FRENCH_MOBILE = /^(?:\+33|0033|0)([67]\d{8})$/;

/** Miroir du backend (`backend/src/domain/phone.ts`) : « +33612345678 », ou `null` si ce n'est pas un mobile français. */
export function normalizeFrenchMobile(input: string): string | null {
  const match = FRENCH_MOBILE.exec(input.replace(/[\s.-]/g, ""));
  return match?.[1] ? `+33${match[1]}` : null;
}

/** « +33612345678 » devient « 06 12 34 56 78 » ; toute autre valeur est rendue telle quelle. */
export function formatFrenchMobile(e164: string): string {
  const match = /^\+33([67]\d{8})$/.exec(e164);
  return match?.[1] ? `0${match[1]}`.replace(/(\d{2})(?=\d)/g, "$1 ") : e164;
}
