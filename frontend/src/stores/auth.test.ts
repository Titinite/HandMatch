import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";

import { useAuthStore } from "./auth";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), post: vi.fn() },
}));

const player = { id: "u1", email: "joueur@exemple.fr", role: "joueur" } as const;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
});

describe("useAuthStore", () => {
  it("charge la session une seule fois", async () => {
    vi.mocked(api.get).mockResolvedValue({ user: player });
    const auth = useAuthStore();

    await auth.ensureLoaded();
    await auth.ensureLoaded();

    expect(auth.user).toEqual(player);
    expect(auth.isAuthenticated).toBe(true);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("considère un 401 comme un visiteur", async () => {
    vi.mocked(api.get).mockRejectedValue(
      new ApiError(401, "UNAUTHENTICATED", "Authentification requise"),
    );
    const auth = useAuthStore();

    await auth.ensureLoaded();

    expect(auth.user).toBeNull();
    expect(auth.isLoaded).toBe(true);
  });

  it("réessaiera plus tard si l'API est injoignable", async () => {
    vi.mocked(api.get).mockRejectedValue(new ApiError(0, "NETWORK_ERROR", "Injoignable"));
    const auth = useAuthStore();

    await auth.ensureLoaded();

    expect(auth.isLoaded).toBe(false);
  });

  it("enregistre l'utilisateur après une connexion", async () => {
    vi.mocked(api.post).mockResolvedValue({ user: player });
    const auth = useAuthStore();

    await auth.login({ email: player.email, password: "un-mot-de-passe-solide" });

    expect(api.post).toHaveBeenCalledWith("/auth/login", {
      email: player.email,
      password: "un-mot-de-passe-solide",
    });
    expect(auth.user).toEqual(player);
  });

  it("efface l'utilisateur après la déconnexion", async () => {
    vi.mocked(api.post).mockResolvedValue({ user: player });
    const auth = useAuthStore();
    await auth.login({ email: player.email, password: "un-mot-de-passe-solide" });

    vi.mocked(api.post).mockResolvedValue(undefined);
    await auth.logout();

    expect(auth.user).toBeNull();
  });
});
