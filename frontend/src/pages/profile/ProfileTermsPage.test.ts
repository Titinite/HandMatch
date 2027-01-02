import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";
import { useProfileRegistrationStore } from "@/stores/profile-registration";
import { createTestRouter } from "@/test/router";

import ProfileTermsPage from "./ProfileTermsPage.vue";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), post: vi.fn() },
}));

const DRAFT = {
  firstName: "Karim",
  lastName: "Benali",
  dateOfBirth: "1990-01-01",
  role: "joueur" as const,
  gender: "feminin" as const,
  email: "karim@exemple.fr",
  password: "un-mot-de-passe-solide",
};

beforeEach(() => {
  vi.mocked(api.post).mockReset();
});

async function mountPage(withDraft = true) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useProfileRegistrationStore();
  if (withDraft) {
    store.save(DRAFT);
  }
  const router = createTestRouter();
  await router.push("/inscription-joueur/conditions");
  await router.isReady();
  const wrapper = mount(ProfileTermsPage, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router, store };
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>["wrapper"];

async function check(wrapper: Wrapper, cgu: boolean, privacy: boolean): Promise<void> {
  const boxes = wrapper.findAll("input[type='checkbox']");
  await boxes[0]?.setValue(cgu);
  await boxes[1]?.setValue(privacy);
}

async function submit(wrapper: Wrapper): Promise<void> {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("ProfileTermsPage", () => {
  it("renvoie à l'étape 1 sans saisie préalable", async () => {
    const { wrapper, router } = await mountPage(false);

    expect(router.currentRoute.value.path).toBe("/inscription-joueur");
    expect(wrapper.find("form").exists()).toBe(false);
  });

  it("propose deux cases distinctes, décochées", async () => {
    const { wrapper } = await mountPage();

    const boxes = wrapper.findAll("input[type='checkbox']");
    expect(boxes).toHaveLength(2);
    expect(boxes.map((box) => (box.element as HTMLInputElement).checked)).toEqual([false, false]);
    expect(wrapper.text()).toContain("Accepter et activer mon profil");
    expect(wrapper.text()).toContain("Annuler");
  });

  it.each([
    ["aucune case cochée", false, false, ["conditions générales", "politique de confidentialité"]],
    ["seules les CGU cochées", true, false, ["politique de confidentialité"]],
    ["seule la confidentialité cochée", false, true, ["conditions générales"]],
  ])("refuse avec %s, sans appeler l'API", async (_label, cgu, privacy, messages) => {
    const { wrapper } = await mountPage();
    await check(wrapper, cgu, privacy);

    await submit(wrapper);

    expect(api.post).not.toHaveBeenCalled();
    messages.forEach((message) => {
      expect(wrapper.text()).toContain(message);
    });
  });

  it("envoie l'inscription avec les deux acceptations, puis redirige et efface le brouillon", async () => {
    vi.mocked(api.post).mockResolvedValue({
      user: { id: "u1", email: DRAFT.email, role: "joueur" },
      profile: { id: "p1", slug: "karim-4f2a9c", firstName: "Karim", status: "actif" },
    });
    const { wrapper, router, store } = await mountPage();
    await check(wrapper, true, true);

    await submit(wrapper);

    expect(api.post).toHaveBeenCalledWith("/profiles/register", {
      ...DRAFT,
      acceptedCgu: true,
      acceptedPrivacy: true,
    });
    expect(router.currentRoute.value.path).toBe("/compte");
    expect(store.draft).toBeNull();
  });

  it("revient à l'étape 1 avec l'erreur quand l'email est déjà utilisé", async () => {
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email"),
    );
    const { wrapper, router, store } = await mountPage();
    await check(wrapper, true, true);

    await submit(wrapper);

    expect(router.currentRoute.value.path).toBe("/inscription-joueur");
    expect(store.errors).toEqual({ email: "Un compte existe déjà avec cet email" });
    expect(store.draft).not.toBeNull();
  });

  it("garde la page et affiche l'erreur pour une panne sans champ concerné", async () => {
    vi.mocked(api.post).mockRejectedValue(new ApiError(500, "INTERNAL_ERROR", "Erreur serveur"));
    const { wrapper, router } = await mountPage();
    await check(wrapper, true, true);

    await submit(wrapper);

    expect(router.currentRoute.value.path).toBe("/inscription-joueur/conditions");
    expect(wrapper.get("[role='alert']").text()).toBe("Erreur serveur");
  });

  it("efface le brouillon et revient à l'accueil avec Annuler", async () => {
    const { wrapper, router, store } = await mountPage();

    const cancel = wrapper.findAll("button").find((button) => button.text() === "Annuler");
    await cancel?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/");
    expect(store.draft).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });
});
