/** Rôles choisis dans le formulaire d'inscription général : le club passe par `/clubs/register`. */
export const SELF_REGISTRABLE_ROLES = ["joueur", "entraineur", "benevole", "parent"] as const;

/** Rôles qu'un visiteur peut obtenir à l'inscription. */
export const REGISTRABLE_ROLES = ["club", ...SELF_REGISTRABLE_ROLES] as const;

/** Tous les rôles, y compris `admin`, qui ne s'obtient jamais à l'inscription. */
export const ROLES = [...REGISTRABLE_ROLES, "admin"] as const;

export type Role = (typeof ROLES)[number];
export type RegistrableRole = (typeof REGISTRABLE_ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
