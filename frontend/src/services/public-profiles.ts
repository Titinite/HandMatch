import { api } from "@/services/api";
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
