import { defineStore } from "pinia";
import { computed, ref } from "vue";

import type { RegistrableRole } from "@/domain/roles";
import { api, ApiError } from "@/services/api";
import type { AuthUser } from "@/types/auth";
import type { ClubRegistrationPayload } from "@/types/club";
import type { ProfileRegistrationPayload } from "@/types/profile";

interface UserResponse {
  user: AuthUser;
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<AuthUser | null>(null);
  const isLoaded = ref(false);
  let loading: Promise<void> | null = null;

  const isAuthenticated = computed(() => user.value !== null);

  /** Interroge l'API ; une réponse 401 signifie simplement « visiteur ». */
  async function fetchCurrentUser(): Promise<void> {
    try {
      const response = await api.get<UserResponse>("/auth/me");
      user.value = response.user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        user.value = null;
        return;
      }
      throw error;
    }
  }

  /** Charge la session une seule fois ; réessaie à la navigation suivante si l'API est injoignable. */
  function ensureLoaded(): Promise<void> {
    if (isLoaded.value) {
      return Promise.resolve();
    }
    loading ??= fetchCurrentUser()
      .then(() => {
        isLoaded.value = true;
      })
      .catch(() => {
        user.value = null;
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  }

  async function register(payload: {
    email: string;
    password: string;
    role: RegistrableRole;
  }): Promise<void> {
    const response = await api.post<UserResponse>("/auth/register", payload);
    user.value = response.user;
    isLoaded.value = true;
  }

  /** Crée le compte, le profil actif et les acceptations légales en une seule requête. */
  async function registerProfile(payload: ProfileRegistrationPayload): Promise<void> {
    const response = await api.post<UserResponse>("/profiles/register", payload);
    user.value = response.user;
    isLoaded.value = true;
  }

  /** Crée le compte et le club en une seule requête ; le club reste en attente de vérification. */
  async function registerClub(payload: ClubRegistrationPayload): Promise<void> {
    const response = await api.post<UserResponse>("/clubs/register", payload);
    user.value = response.user;
    isLoaded.value = true;
  }

  async function login(payload: { email: string; password: string }): Promise<void> {
    const response = await api.post<UserResponse>("/auth/login", payload);
    user.value = response.user;
    isLoaded.value = true;
  }

  async function logout(): Promise<void> {
    await api.post("/auth/logout");
    user.value = null;
  }

  return {
    user,
    isLoaded,
    isAuthenticated,
    ensureLoaded,
    register,
    registerProfile,
    registerClub,
    login,
    logout,
  };
});
