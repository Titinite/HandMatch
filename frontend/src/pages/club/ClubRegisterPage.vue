<template>
  <AuthPageLayout title="Créer le profil de votre club" wide>
    <p class="intro">Le numéro d'affiliation FFHB est vérifié avant l'activation du compte.</p>

    <form class="form" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="name"
        label="Nom du club"
        autocomplete="organization"
        required
        :error="fieldErrors.name"
      />
      <CommuneField v-model="commune" label="Ville" required :error="fieldErrors.communeId" />
      <BaseInput
        v-model="ffhbNumber"
        label="Numéro d'affiliation FFHB"
        inputmode="numeric"
        hint="Disponible sur votre espace fédéral, format 0000000"
        required
        :error="fieldErrors.ffhbNumber"
      />
      <ClubTeamsField v-model="teams" :error="teamsError" />
      <BaseInput
        v-model="email"
        label="Email de contact"
        type="email"
        autocomplete="email"
        hint="Cette adresse vous sert aussi à vous connecter."
        required
        :error="fieldErrors.email"
      />
      <BaseInput
        v-model="password"
        label="Mot de passe"
        type="password"
        autocomplete="new-password"
        hint="12 caractères minimum."
        required
        :error="fieldErrors.password"
      />
      <p v-if="formError" class="form__error" role="alert">{{ formError }}</p>
      <BaseButton type="submit" :disabled="isSubmitting">Créer mon profil club</BaseButton>
    </form>

    <template #alternative>
      Déjà inscrit ?
      <RouterLink :to="{ name: 'login', query: route.query }">Se connecter</RouterLink>
      <br />
      Vous êtes joueur, entraîneur ou bénévole ?
      <RouterLink :to="{ name: 'profile-register' }">Créer un compte personnel</RouterLink>
    </template>
  </AuthPageLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import AuthPageLayout from "@/components/auth/AuthPageLayout.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import ClubTeamsField from "@/components/club/ClubTeamsField.vue";
import CommuneField from "@/components/commune/CommuneField.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import { FFHB_NUMBER_PATTERN } from "@/domain/club";
import { useAuthStore } from "@/stores/auth";
import type { TeamDraft } from "@/types/club";
import type { CommuneSuggestion } from "@/types/commune";

const MIN_TEXT_LENGTH = 2;
const MIN_PASSWORD_LENGTH = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const name = ref("");
const commune = ref<CommuneSuggestion | null>(null);
const ffhbNumber = ref("");
const email = ref("");
const password = ref("");
const teams = ref<TeamDraft[]>([{ id: 1, level: "", gender: "" }]);
const isSubmitting = ref(false);

/** Erreur d'équipes : locale, ou renvoyée par l'API (`teams`, `teams.0.level`...). */
const teamsError = computed(() => {
  const errors = fieldErrors.value;
  const key = Object.keys(errors).find((field) => field === "teams" || field.startsWith("teams."));
  return key === undefined ? undefined : errors[key];
});

function hasDuplicateTeams(): boolean {
  const keys = teams.value.map((team) => `${team.level}:${team.gender}`);
  return new Set(keys).size !== keys.length;
}

// Validation de confort : le serveur reste la source de vérité.
function validate(): void {
  if (name.value.trim().length < MIN_TEXT_LENGTH) {
    setFieldError("name", "Le nom du club est requis");
  }
  if (commune.value === null) {
    setFieldError("communeId", "Choisissez votre ville dans la liste");
  }
  if (!FFHB_NUMBER_PATTERN.test(ffhbNumber.value.trim())) {
    setFieldError("ffhbNumber", "Le numéro FFHB doit contenir 7 chiffres");
  }
  if (!teams.value.every((team) => team.level !== "" && team.gender !== "")) {
    setFieldError("teams", "Choisissez le niveau et le genre de chaque équipe");
  } else if (hasDuplicateTeams()) {
    setFieldError("teams", "Une équipe ne peut être ajoutée qu'une fois");
  }
  if (!EMAIL_PATTERN.test(email.value.trim())) {
    setFieldError("email", "Adresse email invalide");
  }
  if (password.value.length < MIN_PASSWORD_LENGTH) {
    setFieldError("password", "Le mot de passe doit contenir au moins 12 caractères");
  }
}

async function submit(): Promise<void> {
  reset();
  validate();
  const selected = commune.value;
  if (hasFieldErrors.value || selected === null) {
    return;
  }

  isSubmitting.value = true;
  try {
    await auth.registerClub({
      name: name.value.trim(),
      communeId: selected.id,
      ffhbNumber: ffhbNumber.value.trim(),
      teams: teams.value.map(({ level, gender }) => ({ level, gender })),
      email: email.value.trim(),
      password: password.value,
    });
    await router.push({ name: "club-status" });
  } catch (error) {
    handleApiError(error);
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<style scoped>
.intro {
  margin: 0 0 var(--space-6);
  color: var(--color-ink-soft);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.form__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}
</style>
