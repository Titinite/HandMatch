/** Rôles choisis dans le formulaire d'inscription général : le club a son propre parcours. */
export const SELF_REGISTRABLE_ROLES = ["joueur", "entraineur", "benevole", "parent"] as const;

export type SelfRegistrableRole = (typeof SELF_REGISTRABLE_ROLES)[number];

/** Rôles qu'un visiteur peut obtenir à l'inscription (miroir du backend). */
export type RegistrableRole = "club" | SelfRegistrableRole;

/** Tous les rôles, y compris `admin`, qui ne s'obtient jamais à l'inscription. */
export type Role = RegistrableRole | "admin";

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
