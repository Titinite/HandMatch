import { api } from "@/services/api";
import type {
  AdminClubDetail,
  AdminClubSummary,
  ReviewStatus,
  StatusCounts,
  VerificationDecision,
} from "@/types/admin";

export async function fetchClubs(status: ReviewStatus): Promise<AdminClubSummary[]> {
  const response = await api.get<{ clubs: AdminClubSummary[] }>(`/admin/clubs?status=${status}`);
  return response.clubs;
}

export async function fetchStats(): Promise<StatusCounts> {
  const response = await api.get<{ counts: StatusCounts }>("/admin/clubs/stats");
  return response.counts;
}

export async function fetchClub(id: string): Promise<AdminClubDetail> {
  const response = await api.get<{ club: AdminClubDetail }>(
    `/admin/clubs/${encodeURIComponent(id)}`,
  );
  return response.club;
}

export async function sendDecision(
  id: string,
  decision: VerificationDecision,
  note: string,
): Promise<AdminClubDetail> {
  const response = await api.post<{ club: AdminClubDetail }>(
    `/admin/clubs/${encodeURIComponent(id)}/decision`,
    { decision, note },
  );
  return response.club;
}
