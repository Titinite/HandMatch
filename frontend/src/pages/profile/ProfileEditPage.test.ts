import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";
import { createTestRouter } from "@/test/router";
import type { OwnProfile } from "@/types/profile";

import ProfileEditPage from "./ProfileEditPage.vue";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

// La section carrière a ses propres tests : elle est neutralisée ici.
vi.mock("@/components/profile/CareerSection.vue", () => ({ default: { render: () => null } }));

const PROFILE: OwnProfile = {
  id: "p1",
  slug: "karim-4f2a9c",
  firstName: "Karim",
  lastName: "Benali",
  age: 34,
  gender: "masculin",
  role: "joueur",
  status: "actif",
  phone: "+33612345678",
  communeId: "m1",
  city: "Bordeaux",
  mobilityKm: 20,
  positions: ["gardien"],
  soughtLevels: ["regionale_1"],
  about: null,
  isAvailable: false,
};

beforeEach(() => {
  vi.mocked(api.get).mockReset().mockResolvedValue({ profile: PROFILE });
  vi.mocked(api.patch).mockReset();
});

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createTestRouter();
  await router.push("/profil/modifier");
  await router.isReady();
  const wrapper = mount(ProfileEditPage, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

function valueOf(wrapper: Wrapper, selector: string): string | null {
  const element = wrapper.get(selector).element;
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
    ? element.value
    : null;
}

function checkboxFor(wrapper: Wrapper, label: string) {
  return wrapper
    .findAll("label")
    .find((candidate) => candidate.text() === label)
    ?.get("input");
}

async function submit(wrapper: Wrapper): Promise<void> {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("ProfileEditPage", () => {
  it("préremplit le formulaire avec le profil et montre l'âge en lecture seule", async () => {
    const wrapper = await mountPage();

    expect(valueOf(wrapper, "input[autocomplete='given-name']")).toBe("Karim");
    expect(valueOf(wrapper, "input[autocomplete='family-name']")).toBe("Benali");
    expect(valueOf(wrapper, "input[type='tel']")).toBe("06 12 34 56 78");
    expect(valueOf(wrapper, "input[role='combobox']")).toBe("Bordeaux");
    expect(valueOf(wrapper, "input[inputmode='numeric']")).toBe("20");
    expect(wrapper.text()).toContain("Âge : 34 ans");
    expect(wrapper.find("input[type='date']").exists()).toBe(false);
  });

  it("coche les postes et niveaux enregistrés", async () => {
    const wrapper = await mountPage();

    expect((checkboxFor(wrapper, "Gardien")?.element as HTMLInputElement).checked).toBe(true);
    expect((checkboxFor(wrapper, "Pivot")?.element as HTMLInputElement).checked).toBe(false);
    expect((checkboxFor(wrapper, "Régionale 1")?.element as HTMLInputElement).checked).toBe(true);
  });

  it("présente l'interrupteur « En recherche active » avec son explication", async () => {
    const wrapper = await mountPage();

    expect(wrapper.find("input[role='switch']").exists()).toBe(true);
    expect(wrapper.text()).toContain("En recherche active");
    expect(wrapper.text()).toContain("Les clubs voient que vous êtes disponible dès maintenant.");
  });

  it("ne propose pas de poste à un entraîneur", async () => {
    vi.mocked(api.get).mockResolvedValue({
      profile: { ...PROFILE, role: "entraineur", positions: [] },
    });

    const wrapper = await mountPage();

    expect(wrapper.text()).not.toContain("Poste(s)");
    expect(wrapper.text()).toContain("Niveau(x) recherché(s)");
  });

  it("n'envoie que les champs modifiés", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      profile: { ...PROFILE, firstName: "Karima", isAvailable: true },
    });
    const wrapper = await mountPage();

    await wrapper.get("input[autocomplete='given-name']").setValue("Karima");
    await wrapper.get("input[role='switch']").setValue(true);
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", {
      firstName: "Karima",
      isAvailable: true,
    });
    expect(wrapper.text()).toContain("Profil enregistré.");
  });

  it("envoie la liste complète des postes quand on en ajoute un", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      profile: { ...PROFILE, positions: ["gardien", "pivot"] },
    });
    const wrapper = await mountPage();

    await checkboxFor(wrapper, "Pivot")?.setValue(true);
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", { positions: ["gardien", "pivot"] });
  });

  it("n'appelle pas l'API quand rien n'a changé", async () => {
    const wrapper = await mountPage();

    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Aucune modification à enregistrer.");
  });

  it("efface le téléphone et la présentation en les vidant", async () => {
    vi.mocked(api.get).mockResolvedValue({
      profile: { ...PROFILE, about: "Gardien depuis 10 ans" },
    });
    vi.mocked(api.patch).mockResolvedValue({ profile: { ...PROFILE, phone: null, about: null } });
    const wrapper = await mountPage();

    await wrapper.get("input[type='tel']").setValue("");
    await wrapper.get("textarea").setValue("  ");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", { phone: null, about: null });
  });

  it.each([
    ["un téléphone fixe", "input[type='tel']", "01 23 45 67 89", "mobile français invalide"],
    ["une mobilité trop grande", "input[inputmode='numeric']", "250", "de 0 à 200 km"],
    ["une mobilité décimale", "input[inputmode='numeric']", "12.5", "nombre entier"],
    ["un prénom vide", "input[autocomplete='given-name']", "  ", "Prénom requis"],
  ])("refuse %s sans appeler l'API", async (_label, selector, value, message) => {
    const wrapper = await mountPage();

    await wrapper.get(selector).setValue(value);
    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(message);
  });

  it("affiche l'erreur d'un poste invalide sous la liste des postes", async () => {
    vi.mocked(api.patch).mockRejectedValue(
      new ApiError(400, "VALIDATION_ERROR", "Les données envoyées sont invalides", [
        { field: "positions.0", message: "Poste invalide" },
      ]),
    );
    const wrapper = await mountPage();
    await checkboxFor(wrapper, "Pivot")?.setValue(true);

    await submit(wrapper);

    expect(wrapper.get("fieldset [role='alert']").text()).toBe("Poste invalide");
  });

  it("affiche l'erreur générale quand l'enregistrement échoue", async () => {
    vi.mocked(api.patch).mockRejectedValue(new ApiError(500, "INTERNAL_ERROR", "Erreur serveur"));
    const wrapper = await mountPage();
    await wrapper.get("input[autocomplete='given-name']").setValue("Karima");

    await submit(wrapper);

    expect(wrapper.get("[role='alert']").text()).toBe("Erreur serveur");
    expect(wrapper.text()).not.toContain("Profil enregistré.");
  });

  it("affiche un message quand le profil ne se charge pas", async () => {
    vi.mocked(api.get).mockRejectedValue(new ApiError(500, "INTERNAL_ERROR", "Erreur serveur"));

    const wrapper = await mountPage();

    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger votre profil");
    expect(wrapper.find("form").exists()).toBe(false);
  });
});

describe("ProfileEditPage : aperçu de la fiche vue club", () => {
  it("propose de voir son profil tel que les clubs le voient", async () => {
    const wrapper = await mountPage();

    const link = wrapper.find("a[href='/profils/karim-4f2a9c']");
    expect(link.exists()).toBe(true);
    expect(link.text()).toContain("tel que les clubs le voient");
  });
});

describe("ProfileEditPage : genre", () => {
  it("préremplit le genre du profil", async () => {
    const wrapper = await mountPage();

    const select = wrapper.get("select").element;
    expect(select instanceof HTMLSelectElement ? select.value : null).toBe("masculin");
  });

  it("n'envoie le genre que lorsqu'il change", async () => {
    vi.mocked(api.patch).mockResolvedValue({ profile: { ...PROFILE, gender: "feminin" } });
    const wrapper = await mountPage();

    await wrapper.get("select").setValue("feminin");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", { gender: "feminin" });
  });

  it("n'appelle pas l'API quand le genre n'a pas changé", async () => {
    const wrapper = await mountPage();

    await wrapper.get("select").setValue("masculin");
    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
  });
});
