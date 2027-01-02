import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api";
import { getPublicProfile } from "@/services/public-profiles";
import { createTestRouter } from "@/test/router";
import type { PublicProfile } from "@/types/public-profile";

import PublicProfilePage from "./PublicProfilePage.vue";

vi.mock("@/services/public-profiles", () => ({ getPublicProfile: vi.fn() }));

const profile: PublicProfile = {
  functions: [],
  otherFunctionLabel: null,
  ageCategories: [],
  availabilitySlots: [],
  qualifications: [],
  slug: "karim-000001",
  firstName: "Karim",
  role: "joueur",
  gender: "masculin",
  age: 28,
  dateOfBirth: "1998-03-12",
  city: "Bordeaux",
  distanceKm: 12,
  mobilityKm: 25,
  positions: ["gardien"],
  soughtLevels: ["regionale_1", "regionale_2"],
  isAvailable: true,
  about: "Gardien depuis douze ans.",
  photoUrl: null,
  phoneMasked: "06 •• •• •• 01",
  career: [
    { clubName: "Talence Handball Étudiants", startYear: 2022, endYear: null },
    { clubName: "Pessac Handball Loisirs", startYear: 2019, endYear: 2022 },
  ],
};

async function mountAt(slug = "karim-000001") {
  const router = createTestRouter();
  await router.push({ name: "profile-public", params: { slug } });
  await router.isReady();
  const wrapper = mount(PublicProfilePage, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.mocked(getPublicProfile).mockReset().mockResolvedValue(profile);
});

describe("PublicProfilePage", () => {
  it("annonce le chargement avant la réponse", async () => {
    vi.mocked(getPublicProfile).mockReturnValue(new Promise(() => undefined));

    const { wrapper } = await mountAt();

    expect(wrapper.get("[role='status']").text()).toContain("Chargement");
  });

  it("affiche l'en-tête avec le prénom seul et le badge de recherche active", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.get("h1").text()).toBe("Karim");
    expect(wrapper.text()).toContain("Joueur");
    expect(wrapper.text()).toContain("En recherche active");
    expect(getPublicProfile).toHaveBeenCalledWith("karim-000001", expect.any(AbortSignal));
  });

  it("indique quand le profil n'est pas en recherche active", async () => {
    vi.mocked(getPublicProfile).mockResolvedValue({ ...profile, isAvailable: false });

    const { wrapper } = await mountAt();

    expect(wrapper.text()).toContain("Pas en recherche actuellement");
    expect(wrapper.text()).not.toContain("En recherche active");
  });

  it("affiche les informations clés, dont l'âge et la date de naissance", async () => {
    const { wrapper } = await mountAt();

    const facts = wrapper.get("dl").text();
    expect(facts).toContain("28 ans (né le 12 mars 1998)");
    expect(facts).toContain("Gardien");
    expect(facts).toContain("Bordeaux (12 km)");
    expect(facts).toContain("Jusqu'à 25 km");
    expect(facts).toContain("Régionale 1, Régionale 2");
  });

  it("masque le téléphone et le décrit aux lecteurs d'écran", async () => {
    const { wrapper } = await mountAt();

    const phone = wrapper.get(".profile-page__phone");
    expect(phone.get("[aria-hidden='true']").text()).toBe("06 •• •• •• 01");
    expect(phone.get(".visually-hidden").text()).toContain("se terminant par 01");
  });

  it("n'affiche pas les informations absentes", async () => {
    vi.mocked(getPublicProfile).mockResolvedValue({
      ...profile,
      positions: [],
      soughtLevels: [],
      phoneMasked: null,
      city: null,
      distanceKm: null,
    });

    const { wrapper } = await mountAt();

    const facts = wrapper.get("dl").text();
    expect(facts).not.toContain("Poste");
    expect(facts).not.toContain("Niveau recherché");
    expect(facts).not.toContain("Téléphone");
    expect(facts).toContain("Non renseignée");
  });

  it("met « Postes » au pluriel pour plusieurs postes", async () => {
    vi.mocked(getPublicProfile).mockResolvedValue({
      ...profile,
      positions: ["pivot", "demi_centre"],
    });

    const { wrapper } = await mountAt();

    expect(wrapper.get("dl").text()).toContain("Postes");
    expect(wrapper.get("dl").text()).toContain("Pivot, Demi-centre");
  });

  it("liste le parcours et le texte de présentation", async () => {
    const { wrapper } = await mountAt();

    const career = wrapper.get("[aria-labelledby='career-title']").findAll("li");
    expect(career).toHaveLength(2);
    expect(career[0]?.text()).toContain("Talence Handball Étudiants");
    expect(career[0]?.text()).toContain("2022 – en cours");
    expect(career[1]?.text()).toContain("2019 – 2022");
    expect(wrapper.get("[aria-labelledby='about-title']").text()).toContain(
      "Gardien depuis douze ans.",
    );
  });

  it("indique un parcours et une présentation absents", async () => {
    vi.mocked(getPublicProfile).mockResolvedValue({ ...profile, career: [], about: null });

    const { wrapper } = await mountAt();

    expect(wrapper.text()).toContain("Parcours non renseigné.");
    expect(wrapper.text()).toContain("Pas encore de présentation.");
  });

  it("affiche l'initiale tant qu'il n'y a pas de photo, et la photo sinon", async () => {
    const { wrapper } = await mountAt();
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.get(".profile-page__avatar--default").text()).toBe("K");

    vi.mocked(getPublicProfile).mockResolvedValue({
      ...profile,
      photoUrl: "https://exemple.test/photo.png",
    });
    const withPhoto = await mountAt();
    expect(withPhoto.wrapper.get("img").attributes("alt")).toBe("Photo de Karim");
  });

  it("réserve les boutons « Contacter » et « Signaler », désactivés", async () => {
    const { wrapper } = await mountAt();

    const buttons = wrapper.findAll("button");
    const contact = buttons.find((button) => button.text() === "Contacter");
    const report = buttons.find((button) => button.text().startsWith("Signaler ce profil"));
    expect(contact?.attributes("disabled")).toBeDefined();
    expect(report?.attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("Bientôt disponible.");
  });

  it("n'affiche jamais de nom de famille, d'email ni de numéro complet", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.text()).not.toMatch(/@|0639|\+33/);
  });

  it("affiche « Profil introuvable » sur un 404", async () => {
    vi.mocked(getPublicProfile).mockRejectedValue(
      new ApiError(404, "PROFILE_NOT_FOUND", "Profil introuvable"),
    );

    const { wrapper } = await mountAt("inconnu");

    expect(wrapper.get("h1").text()).toBe("Profil introuvable");
    expect(wrapper.find("[role='alert']").exists()).toBe(false);
    expect(wrapper.get("a").attributes("href")).toBe("/");
  });

  it("renvoie un club non vérifié vers le statut de son club", async () => {
    vi.mocked(getPublicProfile).mockRejectedValue(
      new ApiError(403, "CLUB_NOT_VERIFIED", "Club non vérifié"),
    );

    const { wrapper } = await mountAt();

    expect(wrapper.get("h1").text()).toBe("Club non vérifié");
    expect(wrapper.get("a").attributes("href")).toBe("/club/statut");
  });

  it("affiche « Accès refusé » sur un autre 403", async () => {
    vi.mocked(getPublicProfile).mockRejectedValue(new ApiError(403, "FORBIDDEN", "Accès refusé"));

    const { wrapper } = await mountAt();

    expect(wrapper.get("h1").text()).toBe("Accès refusé");
    expect(wrapper.get("a").attributes("href")).toBe("/");
  });

  it("propose de réessayer après une erreur réseau", async () => {
    vi.mocked(getPublicProfile).mockRejectedValueOnce(
      new ApiError(0, "NETWORK_ERROR", "Impossible de joindre le serveur."),
    );
    const { wrapper } = await mountAt();
    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger");

    await wrapper.get("button").trigger("click");
    await flushPromises();

    expect(wrapper.get("h1").text()).toBe("Karim");
    expect(getPublicProfile).toHaveBeenCalledTimes(2);
  });

  it("recharge la fiche quand le slug de l'URL change", async () => {
    const { router } = await mountAt();

    await router.push({ name: "profile-public", params: { slug: "autre-profil" } });
    await flushPromises();

    expect(getPublicProfile).toHaveBeenLastCalledWith("autre-profil", expect.any(AbortSignal));
  });
});

describe("PublicProfilePage : genre", () => {
  it.each([
    ["masculin", "Masculin"],
    ["feminin", "Féminin"],
    ["non_precise", "Sans précision"],
  ] as const)("affiche le genre %s : %s", async (gender, label) => {
    vi.mocked(getPublicProfile).mockResolvedValue({ ...profile, gender });

    const { wrapper } = await mountAt();

    const facts = wrapper.get("dl").text();
    expect(facts).toContain("Genre");
    expect(facts).toContain(label);
  });
});

describe("PublicProfilePage : entraîneur et bénévole", () => {
  const coach: PublicProfile = {
    ...profile,
    role: "entraineur",
    positions: [],
    functions: ["autre", "entraineur_principal"],
    otherFunctionLabel: "Délégué de match",
    ageCategories: ["u15", "u13"],
    availabilitySlots: ["weekend", "mercredi"],
    qualifications: [
      { title: "Diplôme d'entraîneur", year: 2019 },
      { title: "Juge-arbitre", year: null },
    ],
  };

  it("montre fonctions, catégories, disponibilités et qualifications", async () => {
    vi.mocked(getPublicProfile).mockResolvedValue(coach);

    const { wrapper } = await mountAt();

    const facts = wrapper.get("dl").text();
    expect(facts).toContain("Fonctions");
    expect(facts).toContain("Entraîneur principal, Autre : Délégué de match");
    expect(facts).toContain("U13, U15");
    expect(facts).toContain("Mercredi, Week-end");
    const text = wrapper.text();
    expect(text).toContain("Qualifications");
    expect(text).toContain("Diplôme d'entraîneur");
    expect(text).toContain("2019");
    expect(text).toContain("Juge-arbitre");
  });

  it("annonce des qualifications non renseignées", async () => {
    vi.mocked(getPublicProfile).mockResolvedValue({ ...coach, qualifications: [] });

    const { wrapper } = await mountAt();

    expect(wrapper.text()).toContain("Qualifications non renseignées.");
  });

  it("n'affiche rien de tout cela pour un joueur", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.text()).not.toContain("Qualifications");
    expect(wrapper.get("dl").text()).not.toContain("Disponibilités");
  });
});
