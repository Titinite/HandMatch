import { api } from "@/services/api";
import type { PublicClub } from "@/types/public-club";

interface PublicClubResponse {
  club: PublicClub;
}

/** Fiche publique d'un club vérifié ; 404 (`CLUB_NOT_FOUND`) pour tout autre club. */
export async function getPublicClub(slug: string, signal?: AbortSignal): Promise<PublicClub> {
  const response = await api.get<PublicClubResponse>(`/clubs/${encodeURIComponent(slug)}`, signal);
  return response.club;
}
