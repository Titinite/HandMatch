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
  functions: [],
  otherFunctionLabel: null,
  ageCategories: [],
  availabilitySlots: [],
  qualifications: [],
  completion: { percent: 80, missing: ["about"] },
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

describe("ProfileEditPage : entraîneur et bénévole", () => {
  const COACH: OwnProfile = {
    ...PROFILE,
    role: "entraineur",
    positions: [],
    functions: ["entraineur_principal"],
    ageCategories: ["u13"],
    availabilitySlots: ["mercredi"],
    qualifications: [{ title: "Diplôme fédéral", year: 2019 }],
    completion: { percent: 60, missing: ["about", "phone"] },
  };

  async function mountCoach(overrides: Partial<OwnProfile> = {}) {
    vi.mocked(api.get).mockResolvedValue({ profile: { ...COACH, ...overrides } });
    vi.mocked(api.patch).mockResolvedValue({ profile: { ...COACH, ...overrides } });
    return mountPage();
  }

  function inputByLabel(wrapper: Wrapper, label: string) {
    const id = wrapper
      .findAll("label")
      .find((candidate) => candidate.text() === label)
      ?.attributes("for");
    return wrapper.get(`[id="${id ?? ""}"]`);
  }

  /** Les niveaux recherchés ont eux aussi une case « U13 » : on cherche dans le bon groupe. */
  function checkboxIn(wrapper: Wrapper, legend: string, label: string) {
    return wrapper
      .findAll("fieldset")
      .find((group) => group.get("legend").text() === legend)
      ?.findAll("label")
      .find((candidate) => candidate.text() === label)
      ?.get("input");
  }

  function buttonByText(wrapper: Wrapper, text: string) {
    return wrapper.findAll("button").find((button) => button.text() === text);
  }

  it("ne propose pas ces champs à un joueur", async () => {
    const wrapper = await mountPage();

    expect(wrapper.text()).toContain("Poste(s)");
    expect(wrapper.text()).not.toContain("Fonction(s)");
    expect(wrapper.text()).not.toContain("Qualifications et diplômes");
  });

  it("préremplit les champs d'un entraîneur, sans les postes", async () => {
    const wrapper = await mountCoach();

    expect(wrapper.text()).not.toContain("Poste(s)");
    expect(checkboxFor(wrapper, "Entraîneur principal")?.element.checked).toBe(true);
    expect(checkboxFor(wrapper, "Arbitre")?.element.checked).toBe(false);
    expect(checkboxIn(wrapper, "Catégories encadrées", "U13")?.element.checked).toBe(true);
    expect(checkboxIn(wrapper, "Niveau(x) recherché(s)", "U13")?.element.checked).toBe(false);
    expect(checkboxFor(wrapper, "Mercredi")?.element.checked).toBe(true);
    const title = inputByLabel(wrapper, "Intitulé (1)").element;
    const year = inputByLabel(wrapper, "Année (1)").element;
    expect(title instanceof HTMLInputElement ? title.value : null).toBe("Diplôme fédéral");
    expect(year instanceof HTMLInputElement ? year.value : null).toBe("2019");
  });

  it("montre la complétion et les champs à renseigner", async () => {
    const wrapper = await mountCoach();

    expect(wrapper.text()).toContain("Profil complété à 60 %");
    expect(wrapper.text()).toContain("À renseigner : À propos, Téléphone.");
    expect(wrapper.get("progress").attributes("value")).toBe("60");
  });

  it("envoie la liste des fonctions quand on en ajoute une", async () => {
    const wrapper = await mountCoach();

    await checkboxFor(wrapper, "Arbitre")?.setValue(true);
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", {
      functions: ["entraineur_principal", "arbitre"],
    });
  });

  it("exige un libellé avec la fonction « Autre »", async () => {
    const wrapper = await mountCoach();

    await checkboxFor(wrapper, "Autre")?.setValue(true);
    await submit(wrapper);

    const alerts = wrapper.findAll("[role='alert']").map((alert) => alert.text());
    expect(alerts).toContain("Précisez la fonction");
    expect(api.patch).not.toHaveBeenCalled();

    await inputByLabel(wrapper, "Précisez la fonction").setValue("Délégué de match");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", {
      functions: ["entraineur_principal", "autre"],
      otherFunctionLabel: "Délégué de match",
    });
  });

  it("efface le libellé quand « Autre » est décochée", async () => {
    const wrapper = await mountCoach({
      functions: ["autre"],
      otherFunctionLabel: "Délégué de match",
    });

    await checkboxFor(wrapper, "Autre")?.setValue(false);
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", {
      functions: [],
      otherFunctionLabel: null,
    });
  });

  it("envoie les qualifications avec l'année facultative", async () => {
    const wrapper = await mountCoach();

    await buttonByText(wrapper, "Ajouter une qualification")?.trigger("click");
    await inputByLabel(wrapper, "Intitulé (2)").setValue("Juge-arbitre");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", {
      qualifications: [
        { title: "Diplôme fédéral", year: 2019 },
        { title: "Juge-arbitre", year: null },
      ],
    });
  });

  it("refuse une année invalide sans appeler l'API", async () => {
    const wrapper = await mountCoach();

    await inputByLabel(wrapper, "Année (1)").setValue("20x9");
    await submit(wrapper);

    expect(wrapper.text()).toContain("L'année doit être comprise entre 1950 et");
    expect(api.patch).not.toHaveBeenCalled();
  });

  it("vide les qualifications quand on retire la dernière", async () => {
    const wrapper = await mountCoach();

    await wrapper.get("button[aria-label='Retirer la qualification 1']").trigger("click");
    await submit(wrapper);

    expect(api.patch).toHaveBeenCalledWith("/profiles/me", { qualifications: [] });
  });

  it("n'appelle pas l'API quand rien n'a changé", async () => {
    const wrapper = await mountCoach();

    await submit(wrapper);

    expect(api.patch).not.toHaveBeenCalled();
  });
});
