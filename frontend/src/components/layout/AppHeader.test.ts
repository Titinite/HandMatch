import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";

import { createTestRouter } from "@/test/router";
import { useAuthStore } from "@/stores/auth";

import AppHeader from "./AppHeader.vue";

let pinia: ReturnType<typeof createPinia>;

beforeEach(() => {
  pinia = createPinia();
  setActivePinia(pinia);
});

function mountHeader() {
  return mount(AppHeader, { global: { plugins: [pinia, createTestRouter()] } });
}

describe("AppHeader", () => {
  it("propose la connexion et l'inscription aux visiteurs", () => {
    useAuthStore().isLoaded = true;

    const text = mountHeader().text();

    expect(text).toContain("Se connecter");
    expect(text).toContain("Créer un compte");
    expect(text).not.toContain("Se déconnecter");
  });

  it("propose le compte et la déconnexion aux utilisateurs connectés", () => {
    const auth = useAuthStore();
    auth.isLoaded = true;
    auth.user = { id: "u1", email: "joueur@exemple.fr", role: "joueur" };

    const text = mountHeader().text();

    expect(text).toContain("Mon compte");
    expect(text).toContain("Se déconnecter");
    expect(text).not.toContain("Se connecter");
  });
});

describe("AppHeader : lien vers le profil", () => {
  it.each(["joueur", "entraineur", "benevole"] as const)(
    "propose « Mon profil » à un %s",
    (role) => {
      const auth = useAuthStore();
      auth.isLoaded = true;
      auth.user = { id: "u1", email: "x@exemple.fr", role };

      expect(mountHeader().text()).toContain("Mon profil");
    },
  );

  it.each(["club", "parent", "admin"] as const)("ne le propose pas à un %s", (role) => {
    const auth = useAuthStore();
    auth.isLoaded = true;
    auth.user = { id: "u1", email: "x@exemple.fr", role };

    expect(mountHeader().text()).not.toContain("Mon profil");
  });
});
