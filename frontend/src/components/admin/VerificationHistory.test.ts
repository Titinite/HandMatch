import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import type { VerificationEvent } from "@/types/admin";

import VerificationHistory from "./VerificationHistory.vue";

function event(overrides: Partial<VerificationEvent>): VerificationEvent {
  return {
    id: "e1",
    decision: "verifie",
    previousStatus: "en_attente",
    note: null,
    createdAt: "2026-12-12T09:00:00.000Z",
    reviewerEmail: "admin@exemple.fr",
    ...overrides,
  };
}

describe("VerificationHistory", () => {
  it("indique l'absence de décision", () => {
    const wrapper = mount(VerificationHistory, { props: { events: [] } });

    expect(wrapper.text()).toContain("Aucune décision enregistrée.");
  });

  it("distingue une décision d'administrateur d'un changement de numéro FFHB", () => {
    const wrapper = mount(VerificationHistory, {
      props: {
        events: [
          event({
            id: "e2",
            decision: "modification_ffhb",
            previousStatus: "verifie",
            note: "Numéro FFHB modifié : 1234567 → 7654321",
            reviewerEmail: "club@exemple.fr",
          }),
          event({
            id: "e3",
            decision: "refuse",
            previousStatus: "en_attente",
            note: "Introuvable",
          }),
        ],
      },
    });

    const items = wrapper.findAll("li");
    expect(items[0]?.text()).toContain("Numéro FFHB modifié");
    expect(items[0]?.text()).toContain("Détail :");
    expect(items[0]?.text()).toContain("1234567 → 7654321");
    expect(items[1]?.text()).toContain("Refusé");
    expect(items[1]?.text()).toContain("Motif :");
  });

  it("indique un compte supprimé quand l'auteur n'existe plus", () => {
    const wrapper = mount(VerificationHistory, {
      props: { events: [event({ reviewerEmail: null })] },
    });

    expect(wrapper.text()).toContain("un compte supprimé");
  });
});
