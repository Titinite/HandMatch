/** Équipe en cours de saisie dans le formulaire d'inscription d'un club. */
export interface TeamDraft {
  /** Identifiant local, uniquement pour l'affichage de la liste. */
  id: number;
  level: string;
  gender: string;
}

export interface ClubRegistrationPayload {
  name: string;
  city: string;
  ffhbNumber: string;
  teams: { level: string; gender: string }[];
  email: string;
  password: string;
}

export type VerificationStatus = "en_attente" | "verifie" | "refuse" | "suspendu";

export interface OwnClub {
  id: string;
  name: string;
  city: string;
  ffhbNumber: string;
  verificationStatus: VerificationStatus;
  /** Renseigné par l'API seulement pour un club refusé ou suspendu. */
  verificationNote: string | null;
  teams: { id: string; name: string; level: string; gender: string }[];
}
