import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchClubs, fetchStats } from "@/services/admin-clubs";
import { createTestRouter } from "@/test/router";
import type { AdminClubSummary } from "@/types/admin";

import AdminClubsPage from "./AdminClubsPage.vue";

vi.mock("@/services/admin-clubs", () => ({ fetchClubs: vi.fn(), fetchStats: vi.fn() }));

function club(overrides: Partial<AdminClubSummary>): AdminClubSummary {
  return {
    id: "c1",
    name: "AS Exemple",
    city: "Bordeaux",
    ffhbNumber: "1234567",
    verificationStatus: "en_attente",
    createdAt: new Date(Date.now() - 3_600_000).toISOString(),
    requestedAt: new Date(Date.now() - 3_600_000).toISOString(),
    urgency: "ok",
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(fetchClubs).mockReset();
  vi.mocked(fetchStats).mockReset();
  vi.mocked(fetchStats).mockResolvedValue({ en_attente: 3, verifie: 12, refuse: 1, suspendu: 0 });
});

async function mountPage() {
  const router = createTestRouter();
  await router.push("/admin/clubs");
  await router.isReady();
  const wrapper = mount(AdminClubsPage, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe("AdminClubsPage", () => {
  it("affiche les demandes dans l'ordre reçu avec leur niveau d'urgence", async () => {
    vi.mocked(fetchClubs).mockResolvedValue([
      club({ id: "a", name: "Club ancien", urgency: "overdue" }),
      club({ id: "b", name: "Club proche", urgency: "soon" }),
      club({ id: "c", name: "Club récent", urgency: "ok" }),
    ]);

    const wrapper = await mountPage();

    const rows = wrapper.findAll("tbody tr");
    expect(rows).toHaveLength(3);
    expect(rows[0]?.text()).toContain("Club ancien");
    expect(rows[0]?.text()).toContain("En retard");
    expect(rows[1]?.text()).toContain("Échéance proche");
    expect(rows[2]?.text()).toContain("Dans les délais");
    expect(fetchClubs).toHaveBeenCalledWith("en_attente");
  });

  it("affiche le compteur de clubs vérifiés", async () => {
    vi.mocked(fetchClubs).mockResolvedValue([]);

    const wrapper = await mountPage();

    expect(wrapper.text()).toContain("Clubs vérifiés");
    expect(wrapper.text()).toContain("12");
    expect(wrapper.text()).toContain("Aucun club dans cette liste.");
  });

  it("charge les clubs refusés depuis l'onglet dédié, sans colonne d'échéance", async () => {
    vi.mocked(fetchClubs).mockResolvedValueOnce([]);
    vi.mocked(fetchClubs).mockResolvedValueOnce([
      club({ id: "r", name: "Club refusé", verificationStatus: "refuse" }),
    ]);
    const wrapper = await mountPage();

    const tab = wrapper.findAll("button").find((button) => button.text().startsWith("Refusés"));
    await tab?.trigger("click");
    await flushPromises();

    expect(fetchClubs).toHaveBeenLastCalledWith("refuse");
    expect(wrapper.text()).toContain("Club refusé");
    expect(wrapper.text()).not.toContain("Échéance");
  });

  it("signale l'échec du chargement", async () => {
    vi.mocked(fetchClubs).mockRejectedValue(new Error("réseau"));

    const wrapper = await mountPage();

    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger");
  });
});
