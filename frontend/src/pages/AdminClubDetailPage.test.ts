import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchClub, sendDecision } from "@/services/admin-clubs";
import { ApiError } from "@/services/api";
import { createTestRouter } from "@/test/router";
import type { AdminClubDetail } from "@/types/admin";
import type { VerificationStatus } from "@/types/club";

import AdminClubDetailPage from "./AdminClubDetailPage.vue";

vi.mock("@/services/admin-clubs", () => ({ fetchClub: vi.fn(), sendDecision: vi.fn() }));

function detail(status: VerificationStatus): AdminClubDetail {
  return {
    id: "c1",
    name: "AS Exemple",
    city: "Bordeaux",
    ffhbNumber: "1234567",
    verificationStatus: status,
    createdAt: "2026-12-10T09:00:00.000Z",
    requestedAt: "2026-12-12T09:00:00.000Z",
    contactEmail: "club@exemple.fr",
    foundedOn: "1998-01-01",
    verificationNote: null,
    teams: [{ id: "t1", name: "U18 mixte", level: "u18", gender: "mixte" }],
    events: [],
  };
}

beforeEach(() => {
  vi.mocked(fetchClub).mockReset();
  vi.mocked(sendDecision).mockReset();
});

async function mountPage(status: VerificationStatus = "en_attente") {
  vi.mocked(fetchClub).mockResolvedValue(detail(status));
  const router = createTestRouter();
  await router.push("/admin/clubs/c1");
  await router.isReady();
  const wrapper = mount(AdminClubDetailPage, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

function button(wrapper: Awaited<ReturnType<typeof mountPage>>, label: string) {
  const found = wrapper.findAll("button").find((candidate) => candidate.text() === label);
  if (!found) {
    throw new Error(`Bouton introuvable : ${label}`);
  }
  return found;
}

describe("AdminClubDetailPage", () => {
  it("affiche la fiche et un lien sûr vers l'annuaire FFHB", async () => {
    const wrapper = await mountPage();

    expect(wrapper.text()).toContain("AS Exemple");
    expect(wrapper.text()).toContain("1234567");
    expect(wrapper.text()).toContain("U18 mixte");
    const link = wrapper.get("a[target='_blank']");
    expect(link.attributes("rel")).toContain("noopener");
    expect(link.attributes("rel")).toContain("noreferrer");
  });

  it("refuse un refus sans motif, sans appeler l'API", async () => {
    const wrapper = await mountPage();

    await button(wrapper, "Refuser le club").trigger("click");
    await flushPromises();

    expect(sendDecision).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Le motif du refus est obligatoire.");
  });

  it("envoie un refus avec son motif nettoyé", async () => {
    vi.mocked(sendDecision).mockResolvedValue(detail("refuse"));
    const wrapper = await mountPage();

    await wrapper.get("textarea").setValue("  Numéro introuvable  ");
    await button(wrapper, "Refuser le club").trigger("click");
    await flushPromises();

    expect(sendDecision).toHaveBeenCalledWith("c1", "refuse", "Numéro introuvable");
    expect(wrapper.text()).toContain("Le refus est enregistré.");
  });

  it("valide un club sans exiger de motif", async () => {
    vi.mocked(sendDecision).mockResolvedValue(detail("verifie"));
    const wrapper = await mountPage();

    await button(wrapper, "Valider le club").trigger("click");
    await flushPromises();

    expect(sendDecision).toHaveBeenCalledWith("c1", "verifie", "");
    expect(wrapper.text()).toContain("Le club est validé.");
    expect(wrapper.findAll("button")).toHaveLength(0);
  });

  it("ne propose que la revalidation pour un club refusé", async () => {
    const wrapper = await mountPage("refuse");

    expect(wrapper.text()).toContain("Valider le club");
    expect(wrapper.text()).not.toContain("Refuser le club");
    expect(wrapper.find("textarea").exists()).toBe(false);
  });

  it("n'affiche aucune action pour un club déjà vérifié", async () => {
    const wrapper = await mountPage("verifie");

    expect(wrapper.findAll("button")).toHaveLength(0);
  });

  it("recharge la fiche quand le statut a changé entre-temps", async () => {
    vi.mocked(sendDecision).mockRejectedValue(
      new ApiError(409, "CLUB_STATUS_CHANGED", "Le statut du club a changé entre-temps"),
    );
    const wrapper = await mountPage();

    await button(wrapper, "Valider le club").trigger("click");
    await flushPromises();

    expect(fetchClub).toHaveBeenCalledTimes(2);
  });

  it("signale un club introuvable", async () => {
    vi.mocked(fetchClub).mockRejectedValue(new ApiError(404, "CLUB_NOT_FOUND", "Club introuvable"));
    const router = createTestRouter();
    await router.push("/admin/clubs/inconnu");
    await router.isReady();

    const wrapper = mount(AdminClubDetailPage, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.get("[role='alert']").text()).toContain("introuvable");
  });
});
