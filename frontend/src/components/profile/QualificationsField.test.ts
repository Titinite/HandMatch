import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import type { QualificationRow } from "@/domain/profile-staff";

import QualificationsField from "./QualificationsField.vue";

function mountField(rows: QualificationRow[], error?: string) {
  return mount(QualificationsField, { props: { modelValue: rows, error } });
}

function lastEmitted(wrapper: ReturnType<typeof mountField>): unknown {
  return wrapper.emitted("update:modelValue")?.at(-1)?.[0];
}

describe("QualificationsField", () => {
  it("affiche une ligne par qualification, numérotée", () => {
    const wrapper = mountField([
      { title: "Diplôme", year: "2019" },
      { title: "Brevet", year: "" },
    ]);

    const labels = wrapper.findAll("label").map((label) => label.text());
    expect(labels).toEqual(["Intitulé (1)", "Année (1)", "Intitulé (2)", "Année (2)"]);
  });

  it("ajoute une ligne vide", async () => {
    const wrapper = mountField([{ title: "Diplôme", year: "2019" }]);

    const add = wrapper.findAll("button").find((b) => b.text() === "Ajouter une qualification");
    await add?.trigger("click");

    expect(lastEmitted(wrapper)).toEqual([
      { title: "Diplôme", year: "2019" },
      { title: "", year: "" },
    ]);
  });

  it("retire la ligne choisie", async () => {
    const wrapper = mountField([
      { title: "Diplôme", year: "2019" },
      { title: "Brevet", year: "" },
    ]);

    await wrapper.get("button[aria-label='Retirer la qualification 1']").trigger("click");

    expect(lastEmitted(wrapper)).toEqual([{ title: "Brevet", year: "" }]);
  });

  it("modifie l'intitulé et l'année de la bonne ligne", async () => {
    const wrapper = mountField([
      { title: "Diplôme", year: "2019" },
      { title: "Brevet", year: "" },
    ]);

    await wrapper.findAll("input")[2]?.setValue("Juge-arbitre");

    expect(lastEmitted(wrapper)).toEqual([
      { title: "Diplôme", year: "2019" },
      { title: "Juge-arbitre", year: "" },
    ]);
  });

  it("désactive l'ajout au plafond de 10", () => {
    const rows = Array.from({ length: 10 }, () => ({ title: "Brevet", year: "" }));
    const wrapper = mountField(rows);

    const add = wrapper.findAll("button").find((b) => b.text() === "Ajouter une qualification");
    expect(add?.attributes("disabled")).toBeDefined();
  });

  it("affiche l'erreur", () => {
    const wrapper = mountField([], "Année invalide");

    expect(wrapper.get("[role='alert']").text()).toBe("Année invalide");
  });
});
