/** Rôles qu'un visiteur peut choisir à l'inscription (miroir du backend). */
export const REGISTRABLE_ROLES = ["club", "joueur", "entraineur", "benevole", "parent"] as const;

export const ROLES = [...REGISTRABLE_ROLES, "admin"] as const;

export type Role = (typeof ROLES)[number];
export type RegistrableRole = (typeof REGISTRABLE_ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  club: "Club",
  joueur: "Joueur",
  entraineur: "Entraîneur",
  benevole: "Bénévole",
  parent: "Parent ou tuteur",
  admin: "Administrateur",
};

export const REGISTRATION_ROLE_OPTIONS = REGISTRABLE_ROLES.map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));
