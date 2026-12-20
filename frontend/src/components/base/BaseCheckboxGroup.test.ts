import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import BaseCheckboxGroup from "./BaseCheckboxGroup.vue";

const OPTIONS = [
  { value: "pivot", label: "Pivot" },
  { value: "gardien", label: "Gardien" },
];

describe("BaseCheckboxGroup", () => {
  it("regroupe les cases sous une légende et coche les valeurs sélectionnées", () => {
    const wrapper = mount(BaseCheckboxGroup, {
      props: { legend: "Poste(s)", options: OPTIONS, modelValue: ["gardien"] },
    });

    expect(wrapper.get("legend").text()).toBe("Poste(s)");
    const checked = wrapper.findAll("input").map((input) => input.element.checked);
    expect(checked).toEqual([false, true]);
  });

  it("émet la liste mise à jour sans modifier l'ancienne", async () => {
    const selected = ["gardien"];
    const wrapper = mount(BaseCheckboxGroup, {
      props: { legend: "Poste(s)", options: OPTIONS, modelValue: selected },
    });

    await wrapper.findAll("input")[0]?.setValue(true);

    expect(wrapper.emitted("update:modelValue")).toEqual([[["gardien", "pivot"]]]);
    expect(selected).toEqual(["gardien"]);
  });

  it("signale l'erreur de façon accessible", () => {
    const wrapper = mount(BaseCheckboxGroup, {
      props: { legend: "Poste(s)", options: OPTIONS, modelValue: [], error: "Poste invalide" },
    });

    expect(wrapper.get("[role='alert']").text()).toBe("Poste invalide");
    expect(wrapper.get("fieldset").attributes("aria-describedby")).toBe(
      wrapper.get("[role='alert']").attributes("id"),
    );
  });
});
