import type { VueWrapper } from "@vue/test-utils";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/services/api";
import type { CareerEntry } from "@/types/career";

import CareerSection from "./CareerSection.vue";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const ELBEUF: CareerEntry = { id: "e1", clubName: "AS Elbeuf", startYear: 2023, endYear: 2026 };
const ROUEN: CareerEntry = { id: "e2", clubName: "Rouen HB", startYear: 2026, endYear: null };

async function mountSection(entries: CareerEntry[] = [ELBEUF]) {
  vi.mocked(api.get).mockResolvedValue({ entries });
  setActivePinia(createPinia());
  const wrapper = mount(CareerSection);
  await flushPromises();
  return wrapper;
}

function field(wrapper: VueWrapper, label: string) {
  const labelElement = wrapper.findAll("label").find((item) => item.text().startsWith(label));
  return wrapper.get(`[id="${labelElement?.attributes("for") ?? ""}"]`);
}

function valueOf(wrapper: VueWrapper, label: string): string | null {
  const element = field(wrapper, label).element;
  return element instanceof HTMLInputElement ? element.value : null;
}

async function fill(wrapper: VueWrapper, values: { club?: string; start?: string; end?: string }) {
  if (values.club !== undefined) {
    await field(wrapper, "Nom du club").setValue(values.club);
  }
  if (values.start !== undefined) {
    await field(wrapper, "Année de début").setValue(values.start);
  }
  if (values.end !== undefined) {
    await field(wrapper, "Année de fin").setValue(values.end);
  }
}

async function submit(wrapper: VueWrapper) {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

beforeEach(() => {
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset().mockResolvedValue({});
  vi.mocked(api.put).mockReset().mockResolvedValue({});
  vi.mocked(api.delete).mockReset().mockResolvedValue(undefined);
});

describe("CareerSection : affichage", () => {
  it("annonce le chargement", () => {
    vi.mocked(api.get).mockReturnValue(new Promise(() => undefined));
    setActivePinia(createPinia());

    const wrapper = mount(CareerSection);

    expect(wrapper.get("[role='status']").text()).toContain("Chargement");
  });

  it("liste les clubs avec leur période", async () => {
    const wrapper = await mountSection([ROUEN, ELBEUF]);

    const items = wrapper.findAll("li").map((item) => item.text());
    expect(items[0]).toContain("Rouen HB");
    expect(items[0]).toContain("2026 – en cours");
    expect(items[1]).toContain("AS Elbeuf");
    expect(items[1]).toContain("2023 – 2026");
  });

  it("affiche l'état vide", async () => {
    const wrapper = await mountSection([]);

    expect(wrapper.text()).toContain("Aucun club renseigné.");
    expect(wrapper.find("ul").exists()).toBe(false);
  });

  it("propose de réessayer après une erreur de chargement", async () => {
    vi.mocked(api.get).mockRejectedValueOnce(new Error("réseau"));
    setActivePinia(createPinia());
    const wrapper = mount(CareerSection);
    await flushPromises();
    expect(wrapper.get("[role='alert']").text()).toContain("Impossible de charger");

    vi.mocked(api.get).mockResolvedValue({ entries: [ELBEUF] });
    await wrapper.get("button").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("AS Elbeuf");
  });
});

describe("CareerSection : ajout", () => {
  it("ajoute un club, relit la liste et vide le formulaire", async () => {
    const wrapper = await mountSection([]);
    vi.mocked(api.get).mockResolvedValue({ entries: [ELBEUF] });

    await fill(wrapper, { club: "  AS Elbeuf ", start: "2023", end: "2026" });
    await submit(wrapper);

    expect(api.post).toHaveBeenCalledWith("/profiles/me/career", {
      clubName: "AS Elbeuf",
      startYear: 2023,
      endYear: 2026,
    });
    expect(wrapper.text()).toContain("Club ajouté.");
    expect(wrapper.findAll("li")).toHaveLength(1);
    expect(valueOf(wrapper, "Nom du club")).toBe("");
  });

  it("envoie une fin nulle quand le champ est vide", async () => {
    const wrapper = await mountSection([]);

    await fill(wrapper, { club: "Rouen HB", start: "2026" });
    await submit(wrapper);

    expect(api.post).toHaveBeenCalledWith("/profiles/me/career", {
      clubName: "Rouen HB",
      startYear: 2026,
      endYear: null,
    });
  });

  it.each([
    ["nom vide", { club: " ", start: "2023" }, "Le nom du club est requis"],
    ["début sur 3 chiffres", { club: "AS", start: "202" }, "4 chiffres"],
    ["début trop ancien", { club: "AS", start: "1949" }, "comprise entre 1950"],
    ["début trop lointain", { club: "AS", start: "2999" }, "comprise entre 1950"],
    ["fin avant le début", { club: "AS", start: "2024", end: "2023" }, "ne peut pas précéder"],
    ["fin illisible", { club: "AS", start: "2024", end: "abc" }, "4 chiffres"],
  ])("refuse sans appeler l'API : %s", async (_label, values, message) => {
    const wrapper = await mountSection([]);

    await fill(wrapper, values);
    await submit(wrapper);

    expect(wrapper.text()).toContain(message);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("affiche les erreurs de validation du serveur sous les champs", async () => {
    const wrapper = await mountSection([]);
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(400, "VALIDATION_ERROR", "Les données envoyées sont invalides", [
        { field: "clubName", message: "Le nom du club contient des caractères interdits" },
      ]),
    );

    await fill(wrapper, { club: "AS", start: "2023" });
    await submit(wrapper);

    expect(wrapper.text()).toContain("caractères interdits");
  });

  it("affiche le refus du plafond atteint côté serveur", async () => {
    const wrapper = await mountSection([]);
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(409, "CAREER_LIMIT_REACHED", "Vous ne pouvez pas renseigner plus de 20 clubs"),
    );

    await fill(wrapper, { club: "AS", start: "2023" });
    await submit(wrapper);

    expect(wrapper.get("form [role='alert']").text()).toContain("plus de 20 clubs");
  });

  it("remplace le formulaire d'ajout par un message au plafond", async () => {
    const entries = Array.from({ length: 20 }, (_, index) => ({
      id: `e${String(index)}`,
      clubName: `Club ${String(index)}`,
      startYear: 2000,
      endYear: 2001,
    }));
    const wrapper = await mountSection(entries);

    expect(wrapper.find("form").exists()).toBe(false);
    expect(wrapper.text()).toContain("maximum de 20 clubs");

    await wrapper.get("[aria-label='Modifier Club 0']").trigger("click");

    expect(wrapper.find("form").exists()).toBe(true);
  });
});

describe("CareerSection : modification", () => {
  it("remplit le formulaire, enregistre puis revient à l'ajout", async () => {
    const wrapper = await mountSection();

    await wrapper.get("[aria-label='Modifier AS Elbeuf']").trigger("click");
    expect(wrapper.get("h3").text()).toBe("Modifier ce club");
    expect(valueOf(wrapper, "Nom du club")).toBe("AS Elbeuf");
    expect(valueOf(wrapper, "Année de début")).toBe("2023");
    expect(valueOf(wrapper, "Année de fin")).toBe("2026");

    await fill(wrapper, { end: "2025" });
    await submit(wrapper);

    expect(api.put).toHaveBeenCalledWith("/profiles/me/career/e1", {
      clubName: "AS Elbeuf",
      startYear: 2023,
      endYear: 2025,
    });
    expect(wrapper.text()).toContain("Club modifié.");
    expect(wrapper.get("h3").text()).toBe("Ajouter un club");
  });

  it("annule la modification sans rien envoyer", async () => {
    const wrapper = await mountSection();

    await wrapper.get("[aria-label='Modifier AS Elbeuf']").trigger("click");
    const cancel = wrapper.findAll("button").find((button) => button.text() === "Annuler");
    await cancel?.trigger("click");

    expect(wrapper.get("h3").text()).toBe("Ajouter un club");
    expect(valueOf(wrapper, "Nom du club")).toBe("");
    expect(api.put).not.toHaveBeenCalled();
  });
});

describe("CareerSection : suppression", () => {
  it("demande confirmation puis supprime", async () => {
    const wrapper = await mountSection();
    vi.mocked(api.get).mockResolvedValue({ entries: [] });

    await wrapper.get("[aria-label='Supprimer AS Elbeuf']").trigger("click");
    expect(wrapper.text()).toContain("Supprimer « AS Elbeuf » de votre carrière ?");
    expect(api.delete).not.toHaveBeenCalled();

    const confirm = wrapper
      .findAll("button")
      .find((button) => button.text() === "Confirmer la suppression");
    await confirm?.trigger("click");
    await flushPromises();

    expect(api.delete).toHaveBeenCalledWith("/profiles/me/career/e1");
    expect(wrapper.text()).toContain("Club supprimé.");
    expect(wrapper.text()).toContain("Aucun club renseigné.");
  });

  it("abandonne la suppression", async () => {
    const wrapper = await mountSection();

    await wrapper.get("[aria-label='Supprimer AS Elbeuf']").trigger("click");
    const cancel = wrapper.findAll("button").find((button) => button.text() === "Annuler");
    await cancel?.trigger("click");

    expect(api.delete).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("AS Elbeuf");
    expect(wrapper.text()).not.toContain("de votre carrière ?");
  });

  it("affiche l'erreur si la suppression échoue", async () => {
    const wrapper = await mountSection();
    vi.mocked(api.delete).mockRejectedValue(
      new ApiError(404, "CAREER_ENTRY_NOT_FOUND", "Entrée de carrière introuvable"),
    );

    await wrapper.get("[aria-label='Supprimer AS Elbeuf']").trigger("click");
    const confirm = wrapper
      .findAll("button")
      .find((button) => button.text() === "Confirmer la suppression");
    await confirm?.trigger("click");
    await flushPromises();

    expect(wrapper.get("[role='alert']").text()).toContain("introuvable");
    expect(wrapper.text()).toContain("AS Elbeuf");
  });
});
