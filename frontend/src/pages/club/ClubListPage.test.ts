import type { VueWrapper } from "@vue/test-utils";
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listPublicClubs } from "@/services/public-clubs";
import { createTestRouter } from "@/test/router";
import type { PublicClubCard, PublicClubList } from "@/types/club-list";

import ClubListPage from "./ClubListPage.vue";

vi.mock("@/services/public-clubs", () => ({ listPublicClubs: vi.fn() }));

const garonne: PublicClubCard = {
  slug: "handball-club-garonne",
  name: "Handball Club Garonne",
  city: "Bordeaux",
  logoUrl: null,
  levels: ["regionale_1", "u18"],
};

const begles: PublicClubCard = {
  slug: "begles-jeunesse-handball",
  name: "Bègles Jeunesse Handball",
  city: "Bègles",
  logoUrl: null,
  levels: [],
};

function listOf(
  clubs: PublicClubCard[],
  pagination: Partial<PublicClubList["pagination"]> = {},
): PublicClubList {
  return {
    clubs,
    pagination: {
      page: 1,
      pageSize: 12,
      total: clubs.length,
      totalPages: clubs.length > 0 ? 1 : 0,
      ...pagination,
    },
  };
}

async function mountAt(query: Record<string, string> = {}) {
  const router = createTestRouter();
  await router.push({ name: "club-list", query });
  await router.isReady();
  const wrapper = mount(ClubListPage, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

function buttonByText(wrapper: VueWrapper, text: string) {
  return wrapper.findAll("button").find((button) => button.text() === text);
}

function lastParams() {
  return vi.mocked(listPublicClubs).mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.mocked(listPublicClubs)
    .mockReset()
    .mockResolvedValue(listOf([garonne, begles]));
});

describe("ClubListPage", () => {
  it("annonce le chargement avant la réponse", async () => {
    vi.mocked(listPublicClubs).mockReturnValue(new Promise(() => undefined));

    const { wrapper } = await mountAt();

    expect(wrapper.get("[role='status']").text()).toContain("Chargement");
  });

  it("affiche une carte par club, avec son lien vers la fiche", async () => {
    const { wrapper } = await mountAt();

    const links = wrapper.findAll("h2 a");
    expect(links.map((link) => link.text())).toEqual([
      "Handball Club Garonne",
      "Bègles Jeunesse Handball",
    ]);
    expect(links[0]?.attributes("href")).toBe("/clubs/handball-club-garonne");
    expect(wrapper.text()).toContain("Bordeaux");
    expect(wrapper.text()).toContain("2 clubs");
    expect(wrapper.text().match(/Vérifié FFHB/g)).toHaveLength(2);
  });

  it("affiche les niveaux de chaque club par leur libellé", async () => {
    const { wrapper } = await mountAt();

    const levels = wrapper.get("[aria-label='Niveaux']").findAll("li");
    expect(levels.map((level) => level.text())).toEqual(["Régionale 1", "U18"]);
  });

  it("utilise l'URL comme source des filtres et de la page", async () => {
    const { wrapper } = await mountAt({ name: "garonne", city: "bord", page: "2" });

    expect(lastParams()).toEqual({ page: 2, name: "garonne", city: "bord" });
    const [name, city] = wrapper.findAll("input").map((input) => input.element);
    expect(name instanceof HTMLInputElement ? name.value : null).toBe("garonne");
    expect(city instanceof HTMLInputElement ? city.value : null).toBe("bord");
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

  it("lance la recherche en modifiant l'URL, depuis la première page", async () => {
    const { wrapper, router } = await mountAt({ page: "3" });

    const [name, city] = wrapper.findAll("input");
    await name?.setValue("  garonne ");
    await city?.setValue("bord");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ name: "garonne", city: "bord" });
    expect(lastParams()).toEqual({ page: 1, name: "garonne", city: "bord" });
  });

  it("efface la recherche", async () => {
    const { wrapper, router } = await mountAt({ name: "garonne" });

    await buttonByText(wrapper, "Effacer")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({});
    expect(lastParams()).toEqual({ page: 1, name: "", city: "" });
    expect(buttonByText(wrapper, "Effacer")).toBeUndefined();
  });

  it("affiche l'état vide, avec une aide quand une recherche est active", async () => {
    vi.mocked(listPublicClubs).mockResolvedValue(listOf([]));

    const { wrapper } = await mountAt({ name: "zzz" });

    expect(wrapper.text()).toContain("Aucun club trouvé.");
    expect(wrapper.text()).toContain("Modifiez ou effacez votre recherche");
    expect(wrapper.find("ul.club-list__grid").exists()).toBe(false);
  });

  it("propose de revenir à la première page quand la page demandée n'existe pas", async () => {
    vi.mocked(listPublicClubs).mockResolvedValue(listOf([], { page: 9, total: 5, totalPages: 1 }));
    const { wrapper, router } = await mountAt({ page: "9" });
    expect(wrapper.text()).toContain("Aucun club trouvé.");

    await buttonByText(wrapper, "Revenir à la première page")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.page).toBeUndefined();
    expect(lastParams()).toMatchObject({ page: 1 });
  });

  it("masque la pagination quand il n'y a qu'une page", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.find("nav[aria-label='Pagination']").exists()).toBe(false);
  });

  it("navigue entre les pages", async () => {
    vi.mocked(listPublicClubs).mockResolvedValue(listOf([garonne], { total: 30, totalPages: 3 }));
    const { wrapper, router } = await mountAt();
    expect(wrapper.text()).toContain("Page 1 sur 3");
    expect(buttonByText(wrapper, "Précédent")?.attributes("disabled")).toBeDefined();

    await buttonByText(wrapper, "Suivant")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.page).toBe("2");
    expect(lastParams()).toMatchObject({ page: 2 });

    await buttonByText(wrapper, "Précédent")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.page).toBeUndefined();
    expect(lastParams()).toMatchObject({ page: 1 });
  });

  it("désactive « Suivant » sur la dernière page et garde la recherche en changeant de page", async () => {
    vi.mocked(listPublicClubs).mockResolvedValue(
      listOf([garonne], { page: 3, total: 30, totalPages: 3 }),
    );
    const { wrapper, router } = await mountAt({ name: "club", page: "3" });

    expect(buttonByText(wrapper, "Suivant")?.attributes("disabled")).toBeDefined();

    await buttonByText(wrapper, "Précédent")?.trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({ name: "club", page: "2" });
  });

  it("propose de réessayer après une erreur", async () => {
    vi.mocked(listPublicClubs).mockRejectedValueOnce(new Error("réseau"));
    const { wrapper } = await mountAt();
    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger");

    await buttonByText(wrapper, "Réessayer")?.trigger("click");
    await flushPromises();

    expect(wrapper.findAll("h2 a")).toHaveLength(2);
    expect(listPublicClubs).toHaveBeenCalledTimes(2);
  });
});
