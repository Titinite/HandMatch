/** Rôles choisis dans le formulaire d'inscription général : le club a son propre parcours. */
export const SELF_REGISTRABLE_ROLES = ["joueur", "entraineur", "benevole", "parent"] as const;

/** Rôles qu'un visiteur peut obtenir à l'inscription (miroir du backend). */
export const REGISTRABLE_ROLES = ["club", ...SELF_REGISTRABLE_ROLES] as const;

export const ROLES = [...REGISTRABLE_ROLES, "admin"] as const;

export type Role = (typeof ROLES)[number];
export type RegistrableRole = (typeof REGISTRABLE_ROLES)[number];
export type SelfRegistrableRole = (typeof SELF_REGISTRABLE_ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  club: "Club",
  joueur: "Joueur",
  entraineur: "Entraîneur",
  benevole: "Bénévole",
  parent: "Parent ou tuteur",
  admin: "Administrateur",
};

export const REGISTRATION_ROLE_OPTIONS = SELF_REGISTRABLE_ROLES.map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));
