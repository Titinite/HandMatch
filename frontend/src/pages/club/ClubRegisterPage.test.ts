import type { VueWrapper } from "@vue/test-utils";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";
import { searchCommunes } from "@/services/communes";
import { createTestRouter } from "@/test/router";

import ClubRegisterPage from "./ClubRegisterPage.vue";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("@/services/communes", () => ({ searchCommunes: vi.fn() }));

const PASSWORD = "un-mot-de-passe-solide";
const BORDEAUX = { id: "m1", name: "Bordeaux", postalCode: "33000", label: "Bordeaux (33000)" };

beforeEach(() => {
  vi.mocked(api.post).mockReset();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(searchCommunes).mockReset().mockResolvedValue([BORDEAUX]);
});

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createTestRouter();
  await router.push("/inscription-club");
  await router.isReady();
  const wrapper = mount(ClubRegisterPage, { global: { plugins: [pinia, router] } });
  return { wrapper, router };
}

type Wrapper = VueWrapper;

function button(wrapper: Wrapper, label: string) {
  const found = wrapper.findAll("button").find((candidate) => candidate.text() === label);
  if (!found) {
    throw new Error(`Bouton introuvable : ${label}`);
  }
  return found;
}

async function fillIdentity(wrapper: Wrapper, ffhbNumber = "1234567"): Promise<void> {
  const texts = wrapper.findAll("input[type='text']");
  await texts[0]?.setValue("AS Handball Exemple");
  await texts[1]?.setValue("Bord");
  await vi.advanceTimersByTimeAsync(300);
  await flushPromises();
  await wrapper.get("[role='option']").trigger("mousedown");
  await texts[2]?.setValue(ffhbNumber);
  await wrapper.get("input[type='email']").setValue("club@exemple.fr");
  await wrapper.get("input[type='password']").setValue(PASSWORD);
}

async function chooseTeam(wrapper: Wrapper, index: number, level: string, gender: string) {
  const selects = wrapper.findAll("select");
  await selects[index * 2]?.setValue(level);
  await selects[index * 2 + 1]?.setValue(gender);
}

async function submit(wrapper: Wrapper): Promise<void> {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("ClubRegisterPage", () => {
  it("refuse un numéro FFHB au format invalide sans appeler l'API", async () => {
    const { wrapper } = await mountPage();
    await fillIdentity(wrapper, "123");
    await chooseTeam(wrapper, 0, "regionale_1", "masculin");

    await submit(wrapper);

    expect(api.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("7 chiffres");
  });

  it("exige le niveau et le genre de chaque équipe", async () => {
    const { wrapper } = await mountPage();
    await fillIdentity(wrapper);

    await submit(wrapper);

    expect(api.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("niveau et le genre de chaque équipe");
  });

  it("refuse deux équipes identiques", async () => {
    const { wrapper } = await mountPage();
    await fillIdentity(wrapper);
    await button(wrapper, "Ajouter une équipe").trigger("click");
    await chooseTeam(wrapper, 0, "u18", "mixte");
    await chooseTeam(wrapper, 1, "u18", "mixte");

    await submit(wrapper);

    expect(api.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("qu'une fois");
  });

  it("permet une équipe masculine et une féminine au même niveau, puis affiche la confirmation", async () => {
    vi.mocked(api.post).mockResolvedValue({
      user: { id: "u1", email: "club@exemple.fr", role: "club" },
    });
    const { wrapper, router } = await mountPage();
    await fillIdentity(wrapper);
    await button(wrapper, "Ajouter une équipe").trigger("click");
    await chooseTeam(wrapper, 0, "regionale_1", "masculin");
    await chooseTeam(wrapper, 1, "regionale_1", "feminin");

    await submit(wrapper);

    expect(api.post).toHaveBeenCalledWith("/clubs/register", {
      name: "AS Handball Exemple",
      communeId: "m1",
      ffhbNumber: "1234567",
      teams: [
        { level: "regionale_1", gender: "masculin" },
        { level: "regionale_1", gender: "feminin" },
      ],
      email: "club@exemple.fr",
      password: PASSWORD,
    });
    expect(router.currentRoute.value.name).toBe("club-status");
  });

  it("exige de choisir la ville dans la liste de suggestions", async () => {
    const { wrapper } = await mountPage();
    await fillIdentity(wrapper);
    await wrapper.findAll("input[type='text']")[1]?.setValue("Bordeaux");
    await chooseTeam(wrapper, 0, "regionale_1", "masculin");

    await submit(wrapper);

    expect(api.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Choisissez votre ville dans la liste");
  });

  it("retire une équipe de la liste, mais jamais la dernière", async () => {
    const { wrapper } = await mountPage();

    expect(button(wrapper, "Retirer").attributes("disabled")).toBeDefined();

    await button(wrapper, "Ajouter une équipe").trigger("click");
    expect(wrapper.findAll("select")).toHaveLength(4);

    await wrapper
      .findAll("button")
      .filter((b) => b.text() === "Retirer")[0]
      ?.trigger("click");
    expect(wrapper.findAll("select")).toHaveLength(2);
  });

  it("affiche sous le champ FFHB l'erreur d'un numéro déjà utilisé", async () => {
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(
        409,
        "FFHB_ALREADY_USED",
        "Ce numéro FFHB ne peut pas être utilisé. Si vous pensez à une erreur, contactez HandMatch.",
      ),
    );
    const { wrapper } = await mountPage();
    await fillIdentity(wrapper);
    await chooseTeam(wrapper, 0, "regionale_1", "masculin");

    await submit(wrapper);

    expect(wrapper.text()).toContain("ne peut pas être utilisé");
  });
});
