import { defineStore } from "pinia";
import { computed, ref } from "vue";

import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth";
import type { ClubProfilePatch, OwnClub, VerificationStatus } from "@/types/club";

interface OwnClubResponse {
  club: OwnClub;
}

export const useClubStore = defineStore("club", () => {
  const auth = useAuthStore();
  const club = ref<OwnClub | null>(null);
  const loadedFor = ref<string | null>(null);

  const status = computed<VerificationStatus | null>(() => club.value?.verificationStatus ?? null);

  /** Relit le club depuis l'API (le statut peut avoir changé côté serveur). */
  async function refresh(): Promise<void> {
    const response = await api.get<OwnClubResponse>("/clubs/me");
    club.value = response.club;
    loadedFor.value = auth.user?.id ?? null;
  }

  /** Charge le club du compte connecté ; recharge si le compte a changé depuis. */
  async function ensureLoaded(): Promise<void> {
    const userId = auth.user?.id ?? null;
    if (userId === null) {
      club.value = null;
      loadedFor.value = null;
      return;
    }
    if (loadedFor.value === userId) {
      return;
    }
    club.value = null;
    await refresh();
  }

  /** Enregistre les modifications du profil et met à jour le club en mémoire. */
  async function updateProfile(patch: ClubProfilePatch): Promise<OwnClub> {
    const response = await api.patch<OwnClubResponse>("/clubs/me", patch);
    club.value = response.club;
    loadedFor.value = auth.user?.id ?? null;
    return response.club;
  }

  return { club, status, ensureLoaded, refresh, updateProfile };
});
