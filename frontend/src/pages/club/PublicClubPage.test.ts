import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api";
import { getPublicClub } from "@/services/public-clubs";
import { createTestRouter } from "@/test/router";
import type { PublicClub } from "@/types/public-club";

import PublicClubPage from "./PublicClubPage.vue";

vi.mock("@/services/public-clubs", () => ({ getPublicClub: vi.fn() }));

const club: PublicClub = {
  slug: "as-handball-exemple",
  name: "AS Handball Exemple",
  city: "Bordeaux",
  region: "Nouvelle-Aquitaine",
  foundedOn: "1987-09-01",
  ffhbNumber: "9990001",
  logoUrl: null,
  teams: [
    { name: "Régionale 1 masculine", level: "regionale_1", gender: "masculin" },
    { name: "U18 mixte", level: "u18", gender: "mixte" },
  ],
  stats: { teamCount: 2, levelCount: 2, yearsOfExistence: 39, activeOffers: 0, members: 0 },
};

async function mountAt(slug = "as-handball-exemple") {
  const router = createTestRouter();
  await router.push({ name: "club-public", params: { slug } });
  await router.isReady();
  const wrapper = mount(PublicClubPage, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.mocked(getPublicClub).mockReset().mockResolvedValue(club);
});

describe("PublicClubPage", () => {
  it("annonce le chargement avant la réponse", async () => {
    vi.mocked(getPublicClub).mockReturnValue(new Promise(() => undefined));

    const { wrapper } = await mountAt();

    expect(wrapper.get("[role='status']").text()).toContain("Chargement");
  });

  it("affiche l'en-tête, le badge de vérification et le numéro FFHB", async () => {
    const { wrapper } = await mountAt();

    expect(wrapper.get("h1").text()).toBe("AS Handball Exemple");
    expect(wrapper.text()).toContain("Bordeaux, Nouvelle-Aquitaine");
    expect(wrapper.text()).toContain("Fondé en 1987");
    expect(wrapper.text()).toContain("Club vérifié FFHB");
    expect(wrapper.text()).toContain("N° d'affiliation 9990001");
    expect(getPublicClub).toHaveBeenCalledWith("as-handball-exemple", expect.any(AbortSignal));
  });

  it("affiche le bandeau de statistiques", async () => {
    const { wrapper } = await mountAt();

    const stats = wrapper.get("dl").text();
    expect(stats).toContain("Équipes2");
    expect(stats).toContain("Niveaux2");
    expect(stats).toContain("39 ans");
    expect(stats).toContain("Offres actives0");
    expect(stats).toContain("Membres inscrits0");
  });

  it("liste les équipes", async () => {
    const { wrapper } = await mountAt();

    const teams = wrapper.get("[aria-labelledby='teams-title']").findAll("li");
    expect(teams.map((team) => team.text())).toEqual(["Régionale 1 masculine", "U18 mixte"]);
  });

  it.each([
    [0, "Moins d'un an"],
    [1, "1 an"],
    [null, "Non renseigné"],
  ])("formule les années d'existence %s : %s", async (years, label) => {
    vi.mocked(getPublicClub).mockResolvedValue({
      ...club,
      stats: { ...club.stats, yearsOfExistence: years },
    });

    const { wrapper } = await mountAt();

    expect(wrapper.get("dl").text()).toContain(label);
  });

  it("n'affiche pas l'année de création ni la région absentes", async () => {
    vi.mocked(getPublicClub).mockResolvedValue({ ...club, foundedOn: null, region: null });

    const { wrapper } = await mountAt();

    expect(wrapper.text()).not.toContain("Fondé en");
    expect(wrapper.get(".club-page__place").text()).toBe("Bordeaux");
  });

  it("affiche l'initiale du club tant qu'il n'a pas de logo, et le logo sinon", async () => {
    const { wrapper } = await mountAt();
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.get(".club-page__logo--default").text()).toBe("A");

    vi.mocked(getPublicClub).mockResolvedValue({
      ...club,
      logoUrl: "https://exemple.test/logo.png",
    });
    const withLogo = await mountAt();
    expect(withLogo.wrapper.get("img").attributes("alt")).toBe("Logo de AS Handball Exemple");
  });

  it("réserve les emplacements du signalement, des offres et des avis", async () => {
    const { wrapper } = await mountAt();

    const report = wrapper.findAll("button").find((button) => button.text() === "Signaler ce club");
    expect(report?.attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("Offres de recrutement actives");
    expect(wrapper.text()).toContain("Aucune offre de recrutement pour le moment.");
    expect(wrapper.text()).toContain("Avis bientôt disponible");
  });

  it("affiche « Club introuvable » sur un 404", async () => {
    vi.mocked(getPublicClub).mockRejectedValue(
      new ApiError(404, "CLUB_NOT_FOUND", "Club introuvable"),
    );

    const { wrapper } = await mountAt("inconnu");

    expect(wrapper.get("h1").text()).toBe("Club introuvable");
    expect(wrapper.find("[role='alert']").exists()).toBe(false);
    expect(wrapper.get("a").attributes("href")).toBe("/");
  });

  it("propose de réessayer après une erreur réseau", async () => {
    vi.mocked(getPublicClub).mockRejectedValueOnce(
      new ApiError(0, "NETWORK_ERROR", "Impossible de joindre le serveur."),
    );
    const { wrapper } = await mountAt();
    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger");

    await wrapper.get("button").trigger("click");
    await flushPromises();

    expect(wrapper.get("h1").text()).toBe("AS Handball Exemple");
    expect(getPublicClub).toHaveBeenCalledTimes(2);
  });

  it("recharge la fiche quand le slug de l'URL change", async () => {
    const { router } = await mountAt();

    await router.push({ name: "club-public", params: { slug: "autre-club" } });
    await flushPromises();

    expect(getPublicClub).toHaveBeenLastCalledWith("autre-club", expect.any(AbortSignal));
  });
});
