const FRENCH_MOBILE = /^(?:\+33|0033|0)([67]\d{8})$/;

/**
 * Mobile français (06 ou 07) au format international « +33612345678 », ou `null` s'il n'en est pas un.
 * Les espaces, points et tirets de saisie sont ignorés.
 */
export function normalizeFrenchMobile(input: string): string | null {
  const match = FRENCH_MOBILE.exec(input.replace(/[\s.-]/g, ""));
  return match?.[1] ? `+33${match[1]}` : null;
}
