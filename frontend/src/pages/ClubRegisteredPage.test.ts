import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { createTestRouter } from "@/test/router";

import ClubRegisteredPage from "./ClubRegisteredPage.vue";

describe("ClubRegisteredPage", () => {
  it("indique que le club est en cours de vérification, avec le délai de 48 h", async () => {
    const router = createTestRouter();
    await router.push("/inscription-club/confirmation");
    await router.isReady();

    const wrapper = mount(ClubRegisteredPage, { global: { plugins: [router] } });

    expect(wrapper.text()).toContain("en cours de vérification");
    expect(wrapper.text()).toContain("48 h");
  });
});
