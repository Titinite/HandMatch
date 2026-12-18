/** Rôles qui ont un profil sportif : ils s'inscrivent par `/profiles/register` (âge, CGU, profil). */
export const PROFILE_ROLES = ["joueur", "entraineur", "benevole"] as const;

/** Rôles créés par l'inscription simple `/auth/register`, sans profil : le club et les profils ont leur parcours. */
export const SELF_REGISTRABLE_ROLES = ["parent"] as const;

/** Rôles qu'un visiteur peut obtenir à l'inscription. */
const REGISTRABLE_ROLES = ["club", ...PROFILE_ROLES, ...SELF_REGISTRABLE_ROLES] as const;

/** Tous les rôles, y compris `admin`, qui ne s'obtient jamais à l'inscription. */
const ROLES = [...REGISTRABLE_ROLES, "admin"] as const;

export type Role = (typeof ROLES)[number];
export type RegistrableRole = (typeof REGISTRABLE_ROLES)[number];
export type ProfileRole = (typeof PROFILE_ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
