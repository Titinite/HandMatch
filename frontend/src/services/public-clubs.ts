import { api } from "@/services/api";
import type { ClubListParams, PublicClubList } from "@/types/club-list";
import type { PublicClub } from "@/types/public-club";

interface PublicClubResponse {
  club: PublicClub;
}

/** Fiche publique d'un club vérifié ; 404 (`CLUB_NOT_FOUND`) pour tout autre club. */
export async function getPublicClub(slug: string, signal?: AbortSignal): Promise<PublicClub> {
  const response = await api.get<PublicClubResponse>(`/clubs/${encodeURIComponent(slug)}`, signal);
  return response.club;
}

/** Clubs vérifiés, paginés ; seuls les filtres renseignés sont envoyés. */
export async function listPublicClubs(
  params: ClubListParams,
  signal?: AbortSignal,
): Promise<PublicClubList> {
  const search = new URLSearchParams({ page: String(params.page) });
  if (params.name !== "") {
    search.set("name", params.name);
  }
  if (params.city !== "") {
    search.set("city", params.city);
  }
  return api.get<PublicClubList>(`/clubs?${search.toString()}`, signal);
}
