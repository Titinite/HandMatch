import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";
import { searchCommunes } from "@/services/communes";
import { createTestRouter } from "@/test/router";
import type { OwnClub } from "@/types/club";

import ClubProfilePage from "./ClubProfilePage.vue";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), patch: vi.fn() },
}));

vi.mock("@/services/communes", () => ({ searchCommunes: vi.fn() }));

const MERIGNAC = { id: "m2", name: "Mérignac", postalCode: "33700", label: "Mérignac (33700)" };

function ownClub(overrides: Partial<OwnClub> = {}): OwnClub {
  return {
    id: "c1",
    name: "AS Exemple",
    city: "Bordeaux",
    communeId: "m1",
    ffhbNumber: "1234567",
    contactEmail: "club@exemple.fr",
    foundedOn: "1998-05-01",
    verificationStatus: "verifie",
    verificationNote: null,
    teams: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(api.get).mockReset();
  vi.mocked(api.patch).mockReset();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(searchCommunes).mockReset().mockResolvedValue([MERIGNAC]);
});

async function mountPage(club: OwnClub = ownClub()) {
  vi.mocked(api.get).mockResolvedValue({ club });
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createTestRouter();
  await router.push("/club/profil");
  await router.isReady();
  const wrapper = mount(ClubProfilePage, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

function button(wrapper: Wrapper, label: string) {
  const found = wrapper.findAll("button").find((candidate) => candidate.text() === label);
  if (!found) {
    throw new Error(`Bouton introuvable : ${label}`);
  }
  return found;
}

async function setText(wrapper: Wrapper, index: number, value: string): Promise<void> {
  await wrapper.findAll("input[type='text']")[index]?.setValue(value);
}

async function chooseCommune(wrapper: Wrapper, query: string): Promise<void> {
  await wrapper.get("input[role='combobox']").setValue(query);
  await vi.advanceTimersByTimeAsync(300);
  await flushPromises();
  await wrapper.get("[role='option']").trigger("mousedown");
}

async function submit(wrapper: Wrapper): Promise<void> {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("ClubProfilePage", () => {
  it("préremplit le formulaire avec le profil du club", async () => {
    const wrapper = await mountPage();

    const texts = wrapper.findAll("input[type='text']");
    expect((texts[0]?.element as HTMLInputElement).value).toBe("AS Exemple");
    expect((texts[1]?.element as HTMLInputElement).value).toBe("Bordeaux");
    expect((texts[2]?.element as HTMLInputElement).value).toBe("1234567");
    expect((wrapper.get("input[type='date']").element as HTMLInputElement).value).toBe(
      "1998-05-01",
    );
    expect((wrapper.get("input[type='email']").element as HTMLInputElement).value).toBe(
      "club@exemple.fr",
    );
  });

  it("n'envoie que les champs modifiés", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      club: ownClub({ city: "Mérignac", communeId: "m2" }),
    });
    const wrapper = await mountPage();

    await chooseCommune(wrapper, "Mérig");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/clubs/me", { communeId: "m2" });
    expect(wrapper.text()).toContain("Profil enregistré.");
    expect(wrapper.text()).not.toContain("nouvelle vérification");
  });

  it("demande à un club sans commune d'en choisir une avant d'enregistrer", async () => {
    const wrapper = await mountPage(ownClub({ communeId: null }));

    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Choisissez votre ville dans la liste");
  });

  it("n'appelle pas l'API quand rien n'a changé", async () => {
    const wrapper = await mountPage();

    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Aucune modification à enregistrer.");
  });

  it("permet d'effacer la date de création", async () => {
    vi.mocked(api.patch).mockResolvedValue({ club: ownClub({ foundedOn: null }) });
    const wrapper = await mountPage();

    await wrapper.get("input[type='date']").setValue("");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/clubs/me", { foundedOn: null });
  });

  it("avertit puis demande confirmation avant de changer le numéro FFHB", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      club: ownClub({ ffhbNumber: "7654321", verificationStatus: "en_attente" }),
    });
    const wrapper = await mountPage();

    await setText(wrapper, 2, "7654321");
    expect(wrapper.text()).toContain("nouvelle vérification");

    await submit(wrapper);
    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Confirmer et relancer la vérification");

    await button(wrapper, "Confirmer et relancer la vérification").trigger("click");
    await flushPromises();

    expect(api.patch).toHaveBeenCalledWith("/clubs/me", { ffhbNumber: "7654321" });
    expect(wrapper.text()).toContain("de nouveau en cours de vérification");
  });

  it("n'envoie rien si la confirmation est annulée", async () => {
    const wrapper = await mountPage();

    await setText(wrapper, 2, "7654321");
    await submit(wrapper);
    await button(wrapper, "Annuler").trigger("click");

    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain("Confirmer et relancer la vérification");
  });

  it("refuse un numéro FFHB, un email ou une date invalides sans appeler l'API", async () => {
    const wrapper = await mountPage();

    await setText(wrapper, 2, "12");
    await wrapper.get("input[type='date']").setValue("2999-01-01");
    await wrapper.get("input[type='email']").setValue("pas-un-email");
    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("7 chiffres");
    expect(wrapper.text()).toContain("dans le futur");
    expect(wrapper.text()).toContain("Adresse email invalide");
  });

  it("affiche l'erreur d'un numéro FFHB déjà utilisé sur le champ", async () => {
    vi.mocked(api.patch).mockRejectedValue(
      new ApiError(409, "FFHB_ALREADY_USED", "Ce numéro FFHB ne peut pas être utilisé."),
    );
    const wrapper = await mountPage();

    await setText(wrapper, 2, "7654321");
    await submit(wrapper);
    await button(wrapper, "Confirmer et relancer la vérification").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Ce numéro FFHB ne peut pas être utilisé.");
    expect(wrapper.text()).not.toContain("Confirmer et relancer la vérification");
  });

  it("ne propose pas le formulaire à un club suspendu", async () => {
    const wrapper = await mountPage(ownClub({ verificationStatus: "suspendu" }));

    expect(wrapper.find("form").exists()).toBe(false);
    expect(wrapper.text()).toContain("suspendu");
  });
});
