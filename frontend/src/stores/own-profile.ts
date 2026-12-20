import { defineStore } from "pinia";
import { ref } from "vue";

import { api } from "@/services/api";
import type { OwnProfile, OwnProfilePatch } from "@/types/profile";

interface OwnProfileResponse {
  profile: OwnProfile;
}

export const useOwnProfileStore = defineStore("own-profile", () => {
  const profile = ref<OwnProfile | null>(null);

  /** Relit toujours le profil depuis l'API. */
  async function refresh(): Promise<OwnProfile> {
    const response = await api.get<OwnProfileResponse>("/profiles/me");
    profile.value = response.profile;
    return response.profile;
  }

  /** Enregistre les modifications ; le profil renvoyé par le serveur fait foi. */
  async function update(patch: OwnProfilePatch): Promise<OwnProfile> {
    const response = await api.patch<OwnProfileResponse>("/profiles/me", patch);
    profile.value = response.profile;
    return response.profile;
  }

  return { profile, refresh, update };
});
