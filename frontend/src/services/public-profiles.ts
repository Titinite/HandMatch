import { api } from "@/services/api";
import type { ProfileListParams, PublicProfileList } from "@/types/profile-list";
import type { PublicProfile } from "@/types/public-profile";

interface PublicProfileResponse {
  profile: PublicProfile;
}

/**
 * Fiche d'un profil, pour un club vérifié, un administrateur ou le propriétaire.
 * 404 (`PROFILE_NOT_FOUND`) si le profil n'est pas consultable ; 403 sinon.
 */
export async function getPublicProfile(slug: string, signal?: AbortSignal): Promise<PublicProfile> {
  const response = await api.get<PublicProfileResponse>(
    `/profiles/${encodeURIComponent(slug)}`,
    signal,
  );
  return response.profile;
}

/**
 * Profils actifs et majeurs, paginés, pour un club vérifié ou un administrateur ;
 * seuls les filtres renseignés sont envoyés.
 */
export async function listPublicProfiles(
  params: ProfileListParams,
  signal?: AbortSignal,
): Promise<PublicProfileList> {
  const search = new URLSearchParams({ page: String(params.page) });
  if (params.role !== "") {
    search.set("role", params.role);
  }
  if (params.availableOnly) {
    search.set("available", "true");
  }
  return api.get<PublicProfileList>(`/profiles?${search.toString()}`, signal);
}
