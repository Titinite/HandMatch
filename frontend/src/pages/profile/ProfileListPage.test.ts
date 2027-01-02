import type { VueWrapper } from "@vue/test-utils";
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api";
import { listPublicProfiles } from "@/services/public-profiles";
import { createTestRouter } from "@/test/router";
import type { PublicProfileCard, PublicProfileList } from "@/types/profile-list";

import ProfileListPage from "./ProfileListPage.vue";

vi.mock("@/services/public-profiles", () => ({ listPublicProfiles: vi.fn() }));

const karim: PublicProfileCard = {
  slug: "karim-000001",
  firstName: "Karim",
  role: "joueur",
  age: 28,
  positions: ["gardien"],
  city: "Bordeaux",
  distanceKm: 0,
  soughtLevels: ["regionale_1", "regionale_2"],
  isAvailable: true,
  photoUrl: null,
};

const nathalie: PublicProfileCard = {
  slug: "nathalie-000011",
  firstName: "Nathalie",
  role: "entraineur",
  age: 47,
  positions: [],
  city: "Pessac",
  distanceKm: 11,
  soughtLevels: [],
  isAvailable: false,
  photoUrl: null,
};

function listOf(
  profiles: PublicProfileCard[],
  pagination: Partial<PublicProfileList["pagination"]> = {},
): PublicProfileList {
  return {
    profiles,
    pagination: {
      page: 1,
      pageSize: 12,
      total: profiles.length,
      totalPages: profiles.length > 0 ? 1 : 0,
      ...pagination,
    },
  };
}

async function mountAt(query: Record<string, string> = {}) {
  const router = createTestRouter();
  await router.push({ name: "profile-list", query });
  await router.isReady();
  const wrapper = mount(ProfileListPage, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

function buttonByText(wrapper: VueWrapper, text: string) {
  return wrapper.findAll("button").find((button) => button.text() === text);
}

function lastParams() {
  return vi.mocked(listPublicProfiles).mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.mocked(listPublicProfiles)
    .mockReset()
    .mockResolvedValue(listOf([karim, nathalie]));
});

describe("ProfileListPage", () => {
  it("annonce le chargement avant la réponse", async () => {
    vi.mocked(listPublicProfiles).mockReturnValue(new Promise(() => undefined));

    const { wrapper } = await mountAt();

    expect(wrapper.get("[role='status']").text()).toContain("Chargement");
  });

  it("affiche une carte par profil, avec son lien vers la fiche", async () => {
    const { wrapper } = await mountAt();

    const links = wrapper.findAll("h2 a");
    expect(links.map((link) => link.text())).toEqual(["Karim", "Nathalie"]);
    expect(links[0]?.attributes("href")).toBe("/profils/karim-000001");
    expect(wrapper.text()).toContain("2 profils");
  });

  it("affiche le type, l'âge, les postes et la localisation", async () => {
    const { wrapper } = await mountAt();

    const text = wrapper.text();
    expect(text).toContain("Joueur · 28 ans");
    expect(text).toContain("Entraîneur · 47 ans");
    expect(text).toContain("Gardien");
    expect(text).toContain("Bordeaux (moins d'1 km)");
    expect(text).toContain("Pessac (11 km)");
  });

  it("affiche les niveaux recherchés par leur libellé", async () => {
    const { wrapper } = await mountAt();

    const levels = wrapper.get("[aria-label='Niveaux recherchés']").findAll("li");
    expect(levels.map((level) => level.text())).toEqual(["Régionale 1", "Régionale 2"]);
  });

  it("signale les profils disponibles seulement", async () => {
    const { wrapper } = await mountAt();

    const badges = wrapper.findAll(".badge--accepted");
    expect(badges.map((badge) => badge.text())).toEqual(["Disponible"]);
  });

  it("n'affiche que le prénom, jamais de nom de famille ni de contact", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.text()).not.toMatch(/@|\+33|06 \d\d/);
    expect(wrapper.get(".profile-card__avatar--default").text()).toBe("K");
  });

  it("utilise l'URL comme source des filtres et de la page", async () => {
    const { wrapper } = await mountAt({ role: "entraineur", available: "true", page: "2" });

    expect(lastParams()).toEqual({ page: 2, role: "entraineur", availableOnly: true });
    const select = wrapper.get("select").element;
    expect(select instanceof HTMLSelectElement ? select.value : null).toBe("entraineur");
    const toggle = wrapper.get("input[type='checkbox']").element;
    expect(toggle instanceof HTMLInputElement ? toggle.checked : null).toBe(true);
  });

  it.each([
    ["abc", 1],
    ["0", 1],
    ["-3", 1],
    ["5000", 1000],
  ])("ramène la page %s à %i", async (page, expected) => {
    await mountAt({ page });

    expect(lastParams()).toMatchObject({ page: expected });
  });

  it.each([["admin"], ["club"], ["n'importe quoi"]])(
    "ignore le type de profil inconnu %s",
    async (role) => {
      await mountAt({ role });

      expect(lastParams()).toMatchObject({ role: "" });
    },
  );

  it("change de type de profil en modifiant l'URL, depuis la première page", async () => {
    const { wrapper, router } = await mountAt({ page: "3", available: "true" });

    await wrapper.get("select").setValue("benevole");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ role: "benevole", available: "true" });
    expect(lastParams()).toEqual({ page: 1, role: "benevole", availableOnly: true });
  });

  it("filtre sur les profils disponibles, puis retire le filtre", async () => {
    const { wrapper, router } = await mountAt({ role: "joueur", page: "2" });

    await wrapper.get("input[type='checkbox']").setValue(true);
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ role: "joueur", available: "true" });
    expect(lastParams()).toEqual({ page: 1, role: "joueur", availableOnly: true });

    await wrapper.get("input[type='checkbox']").setValue(false);
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ role: "joueur" });
    expect(lastParams()).toEqual({ page: 1, role: "joueur", availableOnly: false });
  });

  it("affiche l'état vide, avec une aide quand un filtre est actif", async () => {
    vi.mocked(listPublicProfiles).mockResolvedValue(listOf([]));

    const { wrapper } = await mountAt({ role: "benevole" });

    expect(wrapper.text()).toContain("Aucun profil trouvé.");
    expect(wrapper.text()).toContain("Modifiez les filtres");
    expect(wrapper.find("ul.profile-list__grid").exists()).toBe(false);
  });

  it("n'affiche pas d'aide sans filtre actif", async () => {
    vi.mocked(listPublicProfiles).mockResolvedValue(listOf([]));

    const { wrapper } = await mountAt();

    expect(wrapper.text()).toContain("Aucun profil trouvé.");
    expect(wrapper.text()).not.toContain("Modifiez les filtres");
  });

  it("propose de revenir à la première page quand la page demandée n'existe pas", async () => {
    vi.mocked(listPublicProfiles).mockResolvedValue(
      listOf([], { page: 9, total: 5, totalPages: 1 }),
    );
    const { wrapper, router } = await mountAt({ page: "9" });
    expect(wrapper.text()).toContain("Aucun profil trouvé.");

    await buttonByText(wrapper, "Revenir à la première page")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.page).toBeUndefined();
    expect(lastParams()).toMatchObject({ page: 1 });
  });

  it("masque la pagination quand il n'y a qu'une page", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.find("nav[aria-label='Pagination']").exists()).toBe(false);
  });

  it("navigue entre les pages en gardant les filtres", async () => {
    vi.mocked(listPublicProfiles).mockResolvedValue(listOf([karim], { total: 30, totalPages: 3 }));
    const { wrapper, router } = await mountAt({ role: "joueur" });
    expect(wrapper.text()).toContain("Page 1 sur 3");
    expect(buttonByText(wrapper, "Précédent")?.attributes("disabled")).toBeDefined();

    await buttonByText(wrapper, "Suivant")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ role: "joueur", page: "2" });
    expect(lastParams()).toMatchObject({ page: 2, role: "joueur" });

    await buttonByText(wrapper, "Précédent")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ role: "joueur" });
  });

  it("désactive « Suivant » sur la dernière page", async () => {
    vi.mocked(listPublicProfiles).mockResolvedValue(
      listOf([karim], { page: 3, total: 30, totalPages: 3 }),
    );
    const { wrapper } = await mountAt({ page: "3" });

    expect(buttonByText(wrapper, "Suivant")?.attributes("disabled")).toBeDefined();
  });

  it("renvoie un club non vérifié vers le statut de son club", async () => {
    vi.mocked(listPublicProfiles).mockRejectedValue(
      new ApiError(403, "CLUB_NOT_VERIFIED", "Club non vérifié"),
    );

    const { wrapper } = await mountAt();

    expect(wrapper.text()).toContain("Club non vérifié");
    expect(wrapper.get("section a").attributes("href")).toBe("/club/statut");
    expect(wrapper.find("ul.profile-list__grid").exists()).toBe(false);
  });

  it("affiche « Accès refusé » sur un autre 403", async () => {
    vi.mocked(listPublicProfiles).mockRejectedValue(new ApiError(403, "FORBIDDEN", "Accès refusé"));

    const { wrapper } = await mountAt();

    expect(wrapper.text()).toContain("Accès refusé");
    expect(wrapper.get("section a").attributes("href")).toBe("/");
  });

  it("propose de réessayer après une erreur", async () => {
    vi.mocked(listPublicProfiles).mockRejectedValueOnce(
      new ApiError(0, "NETWORK_ERROR", "Impossible de joindre le serveur."),
    );
    const { wrapper } = await mountAt();
    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger");

    await buttonByText(wrapper, "Réessayer")?.trigger("click");
    await flushPromises();

    expect(wrapper.findAll("h2 a")).toHaveLength(2);
    expect(listPublicProfiles).toHaveBeenCalledTimes(2);
  });
});
