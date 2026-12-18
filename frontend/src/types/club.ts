/** Équipe en cours de saisie dans le formulaire d'inscription d'un club. */
export interface TeamDraft {
  /** Identifiant local, uniquement pour l'affichage de la liste. */
  id: number;
  level: string;
  gender: string;
}

export interface ClubRegistrationPayload {
  name: string;
  communeId: string;
  ffhbNumber: string;
  teams: { level: string; gender: string }[];
  email: string;
  password: string;
}

export type VerificationStatus = "en_attente" | "verifie" | "refuse" | "suspendu";

/** Modification partielle du profil du club : seuls les champs présents sont envoyés. */
export interface ClubProfilePatch {
  name?: string;
  communeId?: string;
  ffhbNumber?: string;
  /** `null` efface la date. */
  foundedOn?: string | null;
  contactEmail?: string;
}

export interface OwnClub {
  id: string;
  name: string;
  city: string;
  /** Commune du référentiel ; `null` pour un club créé avant son introduction. */
  communeId: string | null;
  ffhbNumber: string;
  verificationStatus: VerificationStatus;
  contactEmail: string;
  /** Date de création du club (AAAA-MM-JJ). */
  foundedOn: string | null;
  /** Renseigné par l'API seulement pour un club refusé ou suspendu. */
  verificationNote: string | null;
  teams: { id: string; name: string; level: string; gender: string }[];
}
