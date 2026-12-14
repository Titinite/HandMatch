import type { VerificationStatus } from "./club";

/** Listes consultables dans le back-office. */
export type ReviewStatus = "en_attente" | "refuse";

export type VerificationDecision = "verifie" | "refuse";

export type VerificationUrgency = "ok" | "soon" | "overdue";

export type StatusCounts = Record<VerificationStatus, number>;

interface AdminClubBase {
  id: string;
  name: string;
  city: string;
  ffhbNumber: string;
  verificationStatus: VerificationStatus;
  /** Date d'inscription du club (ISO 8601). */
  createdAt: string;
}

export interface AdminClubSummary extends AdminClubBase {
  urgency: VerificationUrgency;
}

export interface VerificationEvent {
  id: string;
  decision: VerificationDecision;
  previousStatus: VerificationStatus;
  note: string | null;
  createdAt: string;
  /** `null` si le compte de l'administrateur a été supprimé depuis. */
  reviewerEmail: string | null;
}

export interface AdminClubDetail extends AdminClubBase {
  contactEmail: string;
  foundedOn: string | null;
  verificationNote: string | null;
  teams: { id: string; name: string; level: string | null; gender: string }[];
  events: VerificationEvent[];
}
