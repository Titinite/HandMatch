import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { searchCommunes } from "@/services/communes";
import type { CommuneSuggestion } from "@/types/commune";

import CommuneField from "./CommuneField.vue";

vi.mock("@/services/communes", () => ({ searchCommunes: vi.fn() }));

const BORDEAUX: CommuneSuggestion = {
  id: "m1",
  name: "Bordeaux",
  postalCode: "33000",
  label: "Bordeaux (33000)",
};
const BORDES: CommuneSuggestion = {
  id: "m2",
  name: "Bordes",
  postalCode: "64510",
  label: "Bordes (64510)",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(searchCommunes).mockReset().mockResolvedValue([BORDEAUX, BORDES]);
});

function mountField(modelValue: CommuneSuggestion | null = null, error?: string) {
  return mount(CommuneField, {
    props: { label: "Ville", modelValue, ...(error === undefined ? {} : { error }) },
  });
}

type Wrapper = ReturnType<typeof mountField>;

async function type(wrapper: Wrapper, value: string): Promise<void> {
  await wrapper.get("input").setValue(value);
  await vi.advanceTimersByTimeAsync(300);
  await flushPromises();
}

describe("CommuneField", () => {
  it("n'interroge pas l'API en dessous de 2 caractères", async () => {
    const wrapper = mountField();

    await type(wrapper, "b");

    expect(searchCommunes).not.toHaveBeenCalled();
    expect(wrapper.get("input").attributes("aria-expanded")).toBe("false");
  });

  it("n'envoie qu'une requête après une saisie rapide, avec la dernière valeur", async () => {
    const wrapper = mountField();

    await wrapper.get("input").setValue("bo");
    await wrapper.get("input").setValue("bord");
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();

    expect(searchCommunes).toHaveBeenCalledTimes(1);
    expect(searchCommunes).toHaveBeenCalledWith("bord", expect.any(AbortSignal));
  });

  it("affiche les suggestions dans une liste accessible", async () => {
    const wrapper = mountField();

    await type(wrapper, "bord");

    expect(wrapper.get("input").attributes("role")).toBe("combobox");
    expect(wrapper.get("input").attributes("aria-expanded")).toBe("true");
    expect(wrapper.get("[role='listbox']").isVisible()).toBe(true);
    expect(wrapper.findAll("[role='option']").map((option) => option.text())).toEqual([
      "Bordeaux (33000)",
      "Bordes (64510)",
    ]);
  });

  it("sélectionne une suggestion au clic", async () => {
    const wrapper = mountField();
    await type(wrapper, "bord");

    await wrapper.get("[role='option']").trigger("mousedown");

    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([BORDEAUX]);
    expect((wrapper.get("input").element as HTMLInputElement).value).toBe("Bordeaux (33000)");
    expect(wrapper.get("input").attributes("aria-expanded")).toBe("false");
  });

  it("se pilote au clavier : flèches puis Entrée", async () => {
    const wrapper = mountField();
    await type(wrapper, "bord");

    await wrapper.get("input").trigger("keydown", { key: "ArrowDown" });
    await wrapper.get("input").trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.get("input").attributes("aria-activedescendant")).toBe(
      wrapper.findAll("[role='option']")[1]?.attributes("id"),
    );
    await wrapper.get("input").trigger("keydown", { key: "Enter" });

    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([BORDES]);
  });

  it("referme la liste avec Échap", async () => {
    const wrapper = mountField();
    await type(wrapper, "bord");

    await wrapper.get("input").trigger("keydown", { key: "Escape" });

    expect(wrapper.get("input").attributes("aria-expanded")).toBe("false");
  });

  it("annule le choix dès que le texte est modifié", async () => {
    const wrapper = mountField(BORDEAUX);
    expect((wrapper.get("input").element as HTMLInputElement).value).toBe("Bordeaux (33000)");

    await wrapper.get("input").setValue("Bordea");

    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([null]);
  });

  it("indique qu'aucune commune ne correspond", async () => {
    vi.mocked(searchCommunes).mockResolvedValue([]);
    const wrapper = mountField();

    await type(wrapper, "zzzz");

    expect(wrapper.text()).toContain("Aucune commune trouvée.");
  });

  it("signale une panne de chargement", async () => {
    vi.mocked(searchCommunes).mockRejectedValue(new Error("réseau"));
    const wrapper = mountField();

    await type(wrapper, "bord");

    expect(wrapper.text()).toContain("Impossible de charger les communes");
  });

  it("signale l'erreur de façon accessible", () => {
    const wrapper = mountField(null, "Choisissez votre ville dans la liste");

    expect(wrapper.get("input").attributes("aria-invalid")).toBe("true");
    expect(wrapper.get("[role='alert']").text()).toBe("Choisissez votre ville dans la liste");
  });
});
