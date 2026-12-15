import type {
  VerificationDecision,
  VerificationEventType,
  VerificationUrgency,
} from "@/types/admin";
import type { VerificationStatus } from "@/types/club";

export type BadgeTone = "neutral" | "pending" | "accepted" | "refused";

/** Espace « Mon club » de la fédération, où l'administrateur recoupe le numéro FFHB. */
export const FFHB_DIRECTORY_URL = "https://monclub.ffhandball.fr/";

export const STATUS_BADGES: Record<VerificationStatus, { label: string; tone: BadgeTone }> = {
  en_attente: { label: "En attente", tone: "pending" },
  verifie: { label: "Vérifié", tone: "accepted" },
  refuse: { label: "Refusé", tone: "refused" },
  suspendu: { label: "Suspendu", tone: "refused" },
};

export const URGENCY_BADGES: Record<VerificationUrgency, { label: string; tone: BadgeTone }> = {
  ok: { label: "Dans les délais", tone: "neutral" },
  soon: { label: "Échéance proche", tone: "pending" },
  overdue: { label: "En retard (48 h dépassées)", tone: "refused" },
};

export const EVENT_LABELS: Record<VerificationEventType, string> = {
  verifie: "Validé",
  refuse: "Refusé",
  modification_ffhb: "Numéro FFHB modifié",
};

export const EVENT_TONES: Record<VerificationEventType, BadgeTone> = {
  verifie: "accepted",
  refuse: "refused",
  modification_ffhb: "pending",
};

/** Décisions possibles selon le statut (miroir des règles du backend, ADR-0020). */
export function availableDecisions(status: VerificationStatus): VerificationDecision[] {
  if (status === "en_attente") {
    return ["verifie", "refuse"];
  }
  return status === "refuse" ? ["verifie"] : [];
}

/** Ancienneté d'une demande, en heures puis en jours. */
export function formatAge(createdAt: string, now: Date = new Date()): string {
  const hours = Math.floor((now.getTime() - new Date(createdAt).getTime()) / 3_600_000);
  if (hours < 1) {
    return "moins d'1 h";
  }
  if (hours < 24) {
    return `${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest === 0 ? `${days} j` : `${days} j ${rest} h`;
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

/** Date calendaire sans heure (ex. fondation du club) : pas de décalage de fuseau. */
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(value),
  );
}
