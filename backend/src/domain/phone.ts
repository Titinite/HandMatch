const FRENCH_MOBILE = /^(?:\+33|0033|0)([67]\d{8})$/;

/**
 * Mobile français (06 ou 07) au format international « +33612345678 », ou `null` s'il n'en est pas un.
 * Les espaces, points et tirets de saisie sont ignorés.
 */
export function normalizeFrenchMobile(input: string): string | null {
  const match = FRENCH_MOBILE.exec(input.replace(/[\s.-]/g, ""));
  return match?.[1] ? `+33${match[1]}` : null;
}

const INTERNATIONAL_MOBILE = /^\+33([67]\d{8})$/;

/**
 * Numéro partiellement masqué pour l'affichage : « 06 •• •• •• 42 ». Attend le format stocké
 * (« +33612345678 ») ; renvoie `null` pour tout autre format, plutôt que de laisser fuiter la saisie.
 */
export function maskFrenchMobile(phone: string): string | null {
  const match = INTERNATIONAL_MOBILE.exec(phone);
  if (!match?.[1]) {
    return null;
  }
  const national = `0${match[1]}`;
  return `${national.slice(0, 2)} •• •• •• ${national.slice(-2)}`;
}
