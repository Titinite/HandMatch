<template>
  <AuthPageLayout title="Conditions d'utilisation" wide>
    <form v-if="registration.draft" class="form" novalidate @submit.prevent="submit">
      <p>Avant d'activer votre profil, voici l'essentiel des conditions :</p>
      <ul class="summary">
        <li>
          HandMatch met en relation des clubs de handball amateur et des joueurs, entraîneurs ou
          bénévoles.
        </li>
        <li>Vous vous engagez à fournir des informations exactes.</li>
        <li>
          Vos données sont traitées comme l'explique la politique de confidentialité ; vous pouvez
          supprimer votre profil à tout moment.
        </li>
      </ul>

      <fieldset class="checks">
        <legend class="visually-hidden">Acceptations obligatoires</legend>
        <div>
          <label class="check">
            <input
              v-model="acceptedCgu"
              type="checkbox"
              :aria-invalid="fieldErrors.acceptedCgu ? 'true' : undefined"
              :aria-describedby="fieldErrors.acceptedCgu ? 'error-cgu' : undefined"
            />
            <span>J'accepte les conditions générales d'utilisation</span>
          </label>
          <p v-if="fieldErrors.acceptedCgu" id="error-cgu" class="form__error" role="alert">
            {{ fieldErrors.acceptedCgu }}
          </p>
        </div>
        <div>
          <label class="check">
            <input
              v-model="acceptedPrivacy"
              type="checkbox"
              :aria-invalid="fieldErrors.acceptedPrivacy ? 'true' : undefined"
              :aria-describedby="fieldErrors.acceptedPrivacy ? 'error-privacy' : undefined"
            />
            <span>J'accepte la politique de confidentialité</span>
          </label>
          <p v-if="fieldErrors.acceptedPrivacy" id="error-privacy" class="form__error" role="alert">
            {{ fieldErrors.acceptedPrivacy }}
          </p>
        </div>
      </fieldset>

      <p v-if="formError" class="form__error" role="alert">{{ formError }}</p>
      <div class="actions">
        <BaseButton type="submit" :disabled="isSubmitting"
          >Accepter et activer mon profil</BaseButton
        >
        <BaseButton variant="outline" @click="cancel">Annuler</BaseButton>
      </div>
    </form>
  </AuthPageLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";

import AuthPageLayout from "@/components/auth/AuthPageLayout.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import { useAuthStore } from "@/stores/auth";
import { useProfileRegistrationStore } from "@/stores/profile-registration";

/** Page d'arrivée après l'inscription : à remplacer par la page de bienvenue (HM-42). */
const WELCOME_ROUTE = "account";
const STEP_ONE_FIELDS = ["firstName", "lastName", "dateOfBirth", "role", "email", "password"];

const router = useRouter();
const auth = useAuthStore();
const registration = useProfileRegistrationStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const acceptedCgu = ref(false);
const acceptedPrivacy = ref(false);
const isSubmitting = ref(false);

// Sans saisie à l'étape 1 (rechargement, lien direct), on repart du début.
const hasDraft = computed(() => registration.draft !== null);
if (!hasDraft.value) {
  void router.replace({ name: "profile-register" });
}

async function submit(): Promise<void> {
  reset();
  if (!acceptedCgu.value) {
    setFieldError("acceptedCgu", "Vous devez accepter les conditions générales d'utilisation");
  }
  if (!acceptedPrivacy.value) {
    setFieldError("acceptedPrivacy", "Vous devez accepter la politique de confidentialité");
  }
  if (hasFieldErrors.value || !registration.draft) {
    return;
  }

  isSubmitting.value = true;
  try {
    await auth.registerProfile({
      ...registration.draft,
      acceptedCgu: true,
      acceptedPrivacy: true,
    });
    registration.clear();
    await router.push({ name: WELCOME_ROUTE });
  } catch (error) {
    handleApiError(error);
    // Une erreur sur un champ de l'étape 1 (email déjà utilisé...) s'y corrige.
    if (Object.keys(fieldErrors.value).some((field) => STEP_ONE_FIELDS.includes(field))) {
      registration.failWith(fieldErrors.value);
      await router.push({ name: "profile-register" });
    }
  } finally {
    isSubmitting.value = false;
  }
}

async function cancel(): Promise<void> {
  registration.clear();
  await router.push({ name: "home" });
}
</script>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.summary {
  margin: 0;
  padding-left: var(--space-6);
  color: var(--color-ink-soft);
}

.checks {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  border: none;
}

.check {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  cursor: pointer;
}

.check input {
  margin-top: var(--space-1);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.form__error {
  margin: var(--space-1) 0 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}
</style>
