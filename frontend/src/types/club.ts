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
