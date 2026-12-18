import { defineStore } from "pinia";
import { ref } from "vue";

import type { ProfileRegistrationDraft } from "@/types/profile";

/**
 * Brouillon de l'inscription entre les deux étapes. Gardé en mémoire uniquement : jamais dans
 * le stockage du navigateur, car il contient le mot de passe.
 */
export const useProfileRegistrationStore = defineStore("profile-registration", () => {
  const draft = ref<ProfileRegistrationDraft | null>(null);
  /** Erreurs renvoyées par le serveur, à afficher à l'étape 1. */
  const errors = ref<Record<string, string>>({});

  function save(value: ProfileRegistrationDraft): void {
    draft.value = value;
    errors.value = {};
  }

  function failWith(fieldErrors: Record<string, string>): void {
    errors.value = fieldErrors;
  }

  /** Lit puis efface les erreurs : elles ne s'affichent qu'une fois. */
  function takeErrors(): Record<string, string> {
    const taken = errors.value;
    errors.value = {};
    return taken;
  }

  function clear(): void {
    draft.value = null;
    errors.value = {};
  }

  return { draft, errors, save, failWith, takeErrors, clear };
});
