import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it } from "vitest";

import { getAge } from "@/domain/age";
import { useProfileRegistrationStore } from "@/stores/profile-registration";
import { createTestRouter } from "@/test/router";

import ProfileRegisterPage from "./ProfileRegisterPage.vue";

const PASSWORD = "un-mot-de-passe-solide";
const YEAR = new Date().getFullYear();

async function mountPage(
  prepare?: (store: ReturnType<typeof useProfileRegistrationStore>) => void,
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useProfileRegistrationStore();
  prepare?.(store);
  const router = createTestRouter();
  await router.push("/inscription-joueur");
  await router.isReady();
  const wrapper = mount(ProfileRegisterPage, { global: { plugins: [pinia, router] } });
  return { wrapper, router, store };
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>["wrapper"];

async function fill(wrapper: Wrapper, overrides: Record<string, string> = {}): Promise<void> {
  const values = {
    firstName: "Karim",
    lastName: "Benali",
    dateOfBirth: `${String(YEAR - 30)}-01-01`,
    role: "joueur",
    email: "karim@exemple.fr",
    password: PASSWORD,
    gender: "masculin",
    confirmation: PASSWORD,
    ...overrides,
  };
  const texts = wrapper.findAll("input[type='text']");
  const passwords = wrapper.findAll("input[type='password']");
  await texts[0]?.setValue(values.firstName);
  await texts[1]?.setValue(values.lastName);
  await wrapper.get("input[type='date']").setValue(values.dateOfBirth);
  const selects = wrapper.findAll("select");
  await selects[0]?.setValue(values.role);
  await selects[1]?.setValue(values.gender);
  await wrapper.get("input[type='email']").setValue(values.email);
  await passwords[0]?.setValue(values.password);
  await passwords[1]?.setValue(values.confirmation);
}

async function submit(wrapper: Wrapper): Promise<void> {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("ProfileRegisterPage", () => {
  it("annonce l'âge et l'absence d'autorisation parentale pour un majeur", async () => {
    const { wrapper } = await mountPage();

    await fill(wrapper);

    const age = getAge(`${String(YEAR - 30)}-01-01`);
    expect(wrapper.get("[role='status']").text()).toBe(
      `Karim a ${String(age)} ans. Aucune autorisation parentale n'est nécessaire.`,
    );
  });

  it("annonce que l'inscription d'un mineur n'est pas disponible", async () => {
    const { wrapper } = await mountPage();

    await fill(wrapper, { dateOfBirth: `${String(YEAR - 10)}-06-15` });

    expect(wrapper.get("[role='status']").text()).toContain("moins de 18 ans");
  });

  it("refuse un mineur sans passer à l'étape 2", async () => {
    const { wrapper, router, store } = await mountPage();
    await fill(wrapper, { dateOfBirth: `${String(YEAR - 10)}-06-15` });

    await submit(wrapper);

    expect(wrapper.get("[role='alert']").text()).toContain("moins de 18 ans");
    expect(router.currentRoute.value.path).toBe("/inscription-joueur");
    expect(store.draft).toBeNull();
  });

  it("refuse deux mots de passe différents", async () => {
    const { wrapper, router } = await mountPage();
    await fill(wrapper, { confirmation: "autre-mot-de-passe-solide" });

    await submit(wrapper);

    expect(wrapper.text()).toContain("Les mots de passe ne correspondent pas");
    expect(router.currentRoute.value.path).toBe("/inscription-joueur");
  });

  it("refuse un formulaire vide en signalant chaque champ", async () => {
    const { wrapper } = await mountPage();

    await submit(wrapper);

    expect(wrapper.text()).toContain("Prénom requis");
    expect(wrapper.text()).toContain("Nom requis");
    expect(wrapper.text()).toContain("Date de naissance invalide");
    expect(wrapper.text()).toContain("Choisissez votre profil");
  });

  it("garde la saisie en mémoire et passe aux conditions", async () => {
    const { wrapper, router, store } = await mountPage();
    await fill(wrapper, { firstName: "  Karim ", role: "entraineur" });

    await submit(wrapper);

    expect(router.currentRoute.value.path).toBe("/inscription-joueur/conditions");
    expect(store.draft).toEqual({
      firstName: "Karim",
      lastName: "Benali",
      dateOfBirth: `${String(YEAR - 30)}-01-01`,
      role: "entraineur",
      gender: "masculin",
      email: "karim@exemple.fr",
      password: PASSWORD,
    });
  });

  it("affiche les erreurs du serveur renvoyées par l'étape 2, une seule fois", async () => {
    const { wrapper, store } = await mountPage((s) => {
      s.save({
        firstName: "Karim",
        lastName: "Benali",
        dateOfBirth: "1990-01-01",
        role: "joueur",
        gender: "masculin",
        email: "karim@exemple.fr",
        password: PASSWORD,
      });
      s.failWith({ email: "Un compte existe déjà avec cet email" });
    });

    expect(wrapper.text()).toContain("Un compte existe déjà avec cet email");
    const firstNameInput = wrapper.findAll("input[type='text']")[0]?.element;
    expect(firstNameInput).toBeInstanceOf(HTMLInputElement);
    expect(firstNameInput instanceof HTMLInputElement ? firstNameInput.value : null).toBe("Karim");
    expect(store.takeErrors()).toEqual({});
  });
});

describe("ProfileRegisterPage : genre", () => {
  it("propose les trois valeurs après « Je suis »", async () => {
    const { wrapper } = await mountPage();

    const options = wrapper.findAll("select")[1]?.findAll("option");
    expect(options?.map((option) => option.text())).toEqual([
      "Choisir une option",
      "Masculin",
      "Féminin",
      "Sans précision",
    ]);
  });

  it("refuse l'inscription sans genre, sans passer à l'étape 2", async () => {
    const { wrapper, router, store } = await mountPage();
    await fill(wrapper, { gender: "" });

    await submit(wrapper);

    expect(wrapper.text()).toContain("Choisissez une option");
    expect(router.currentRoute.value.path).toBe("/inscription-joueur");
    expect(store.draft).toBeNull();
  });

  it("garde le genre choisi dans le brouillon", async () => {
    const { wrapper, store } = await mountPage();
    await fill(wrapper, { gender: "non_precise" });

    await submit(wrapper);

    expect(store.draft?.gender).toBe("non_precise");
  });

  it("reprend le genre en revenant de l'étape 2", async () => {
    const { wrapper } = await mountPage((s) => {
      s.save({
        firstName: "Karim",
        lastName: "Benali",
        dateOfBirth: "1990-01-01",
        role: "joueur",
        gender: "feminin",
        email: "karim@exemple.fr",
        password: PASSWORD,
      });
    });

    const select = wrapper.findAll("select")[1]?.element;
    expect(select instanceof HTMLSelectElement ? select.value : null).toBe("feminin");
  });
});
