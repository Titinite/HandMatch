/** Rôles à profil : ils s'inscrivent par le parcours « Créer mon profil » (âge, CGU, profil). */
export const PROFILE_ROLES = ["joueur", "entraineur", "benevole"] as const;

export type ProfileRole = (typeof PROFILE_ROLES)[number];

/** Rôles créés par l'inscription simple, sans profil. */
type SelfRegistrableRole = "parent";

/** Rôles qu'un visiteur peut obtenir à l'inscription (miroir du backend). */
export type RegistrableRole = "club" | ProfileRole | SelfRegistrableRole;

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

export const PROFILE_ROLE_OPTIONS = PROFILE_ROLES.map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));
