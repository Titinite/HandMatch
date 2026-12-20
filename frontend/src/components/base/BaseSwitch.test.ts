import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import BaseSwitch from "./BaseSwitch.vue";

describe("BaseSwitch", () => {
  it("est un interrupteur nommé par son libellé et décrit par son texte d'aide", () => {
    const wrapper = mount(BaseSwitch, {
      props: { label: "En recherche active", hint: "Les clubs le voient", modelValue: false },
    });

    const input = wrapper.get("input");
    expect(input.attributes("role")).toBe("switch");
    expect(wrapper.get("label").text()).toContain("En recherche active");
    expect(wrapper.get(`#${input.attributes("aria-describedby") ?? ""}`).text()).toBe(
      "Les clubs le voient",
    );
  });

  it("émet la nouvelle valeur au clic", async () => {
    const wrapper = mount(BaseSwitch, { props: { label: "Actif", modelValue: false } });

    await wrapper.get("input").setValue(true);

    expect(wrapper.emitted("update:modelValue")).toEqual([[true]]);
  });
});
