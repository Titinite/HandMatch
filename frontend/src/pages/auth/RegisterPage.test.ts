import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";
import { createTestRouter } from "@/test/router";

import RegisterPage from "./RegisterPage.vue";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), post: vi.fn() },
}));

const PASSWORD = "un-mot-de-passe-solide";

beforeEach(() => {
  vi.mocked(api.post).mockReset();
});

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createTestRouter();
  await router.push("/inscription");
  await router.isReady();
  const wrapper = mount(RegisterPage, { global: { plugins: [pinia, router] } });
  return { wrapper, router };
}

async function fillAndSubmit(
  wrapper: Awaited<ReturnType<typeof mountPage>>["wrapper"],
  password: string,
): Promise<void> {
  await wrapper.get("input[type='email']").setValue("parent@exemple.fr");
  await wrapper.get("input[type='password']").setValue(password);
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("RegisterPage (parent ou tuteur)", () => {
  it("ne propose pas de choix de rôle", async () => {
    const { wrapper } = await mountPage();

    expect(wrapper.find("select").exists()).toBe(false);
  });

  it("refuse un mot de passe trop court sans appeler l'API", async () => {
    const { wrapper } = await mountPage();

    await fillAndSubmit(wrapper, "onze-caract");

    expect(api.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("au moins 12 caractères");
  });

  it("crée un compte parent puis redirige vers l'accueil", async () => {
    vi.mocked(api.post).mockResolvedValue({
      user: { id: "u1", email: "parent@exemple.fr", role: "parent" },
    });
    const { wrapper, router } = await mountPage();

    await fillAndSubmit(wrapper, PASSWORD);

    expect(api.post).toHaveBeenCalledWith("/auth/register", {
      email: "parent@exemple.fr",
      password: PASSWORD,
      role: "parent",
    });
    expect(router.currentRoute.value.path).toBe("/");
  });

  it("affiche l'erreur renvoyée quand l'email est déjà utilisé", async () => {
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email"),
    );
    const { wrapper } = await mountPage();

    await fillAndSubmit(wrapper, PASSWORD);

    expect(wrapper.text()).toContain("Un compte existe déjà avec cet email");
  });
});
