<template>
  <AuthPageLayout title="Créer mon profil" wide>
    <form class="form" novalidate @submit.prevent="submit">
      <div class="form__row">
        <BaseInput
          v-model="firstName"
          label="Prénom"
          autocomplete="given-name"
          required
          :error="fieldErrors.firstName"
        />
        <BaseInput
          v-model="lastName"
          label="Nom"
          autocomplete="family-name"
          required
          :error="fieldErrors.lastName"
        />
      </div>
      <BaseInput
        v-model="dateOfBirth"
        label="Date de naissance"
        type="date"
        autocomplete="bday"
        required
        :error="fieldErrors.dateOfBirth"
      />
      <p class="form__age" role="status">{{ ageMessage }}</p>
      <BaseSelect
        v-model="role"
        label="Je suis"
        placeholder="Choisir un profil"
        :options="PROFILE_ROLE_OPTIONS"
        required
        :error="fieldErrors.role"
      />
      <BaseSelect
        v-model="gender"
        label="Genre"
        placeholder="Choisir une option"
        :options="PROFILE_GENDER_OPTIONS"
        required
        :error="fieldErrors.gender"
      />
      <BaseInput
        v-model="email"
        label="Adresse email"
        type="email"
        autocomplete="email"
        required
        :error="fieldErrors.email"
      />
      <div class="form__row">
        <BaseInput
          v-model="password"
          label="Mot de passe"
          type="password"
          autocomplete="new-password"
          hint="12 caractères minimum."
          required
          :error="fieldErrors.password"
        />
        <BaseInput
          v-model="passwordConfirmation"
          label="Confirmation du mot de passe"
          type="password"
          autocomplete="new-password"
          required
          :error="fieldErrors.passwordConfirmation"
        />
      </div>
      <p v-if="formError" class="form__error" role="alert">{{ formError }}</p>
      <BaseButton type="submit">Continuer</BaseButton>
    </form>

    <template #alternative>
      Déjà inscrit ?
      <RouterLink :to="{ name: 'login', query: route.query }">Se connecter</RouterLink>
      <br />
      Vous représentez un club ?
      <RouterLink :to="{ name: 'club-register' }">Inscrire mon club</RouterLink>
      <br />
      Vous êtes parent ou tuteur ?
      <RouterLink :to="{ name: 'register', query: route.query }">Créer un compte parent</RouterLink>
    </template>
  </AuthPageLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import AuthPageLayout from "@/components/auth/AuthPageLayout.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import BaseSelect from "@/components/base/BaseSelect.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import { getAgeStatus, isPlausibleBirthDate } from "@/domain/age";
import { isProfileGender, PROFILE_GENDER_OPTIONS } from "@/domain/profile";
import type { ProfileRole } from "@/domain/roles";
import { PROFILE_ROLE_OPTIONS, PROFILE_ROLES } from "@/domain/roles";
import { useProfileRegistrationStore } from "@/stores/profile-registration";

const MIN_PASSWORD_LENGTH = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MINOR_MESSAGE =
  "L'inscription des moins de 18 ans n'est pas encore disponible sur HandMatch.";

const route = useRoute();
const router = useRouter();
const registration = useProfileRegistrationStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError } = useFormErrors();

// Retour depuis l'étape 2 : on reprend la saisie et on affiche les erreurs du serveur.
const saved = registration.draft;
const firstName = ref(saved?.firstName ?? "");
const lastName = ref(saved?.lastName ?? "");
const dateOfBirth = ref(saved?.dateOfBirth ?? "");
const role = ref<string>(saved?.role ?? "");
const gender = ref<string>(saved?.gender ?? "");
const email = ref(saved?.email ?? "");
const password = ref(saved?.password ?? "");
const passwordConfirmation = ref(saved?.password ?? "");
Object.entries(registration.takeErrors()).forEach(([field, message]) => {
  setFieldError(field, message);
});

function isProfileRole(value: string): value is ProfileRole {
  return (PROFILE_ROLES as readonly string[]).includes(value);
}

/** Message dynamique sous la date de naissance, annoncé aux lecteurs d'écran. */
const ageMessage = computed(() => {
  if (!isPlausibleBirthDate(dateOfBirth.value)) {
    return "";
  }
  const { age, isMinor } = getAgeStatus(dateOfBirth.value);
  if (isMinor) {
    return MINOR_MESSAGE;
  }
  const name = firstName.value.trim();
  return name === ""
    ? ""
    : `${name} a ${String(age)} ans. Aucune autorisation parentale n'est nécessaire.`;
});

// Validation de confort : le serveur reste la source de vérité.
function validate(): void {
  if (firstName.value.trim() === "") {
    setFieldError("firstName", "Prénom requis");
  }
  if (lastName.value.trim() === "") {
    setFieldError("lastName", "Nom requis");
  }
  if (!isPlausibleBirthDate(dateOfBirth.value)) {
    setFieldError("dateOfBirth", "Date de naissance invalide");
  } else if (getAgeStatus(dateOfBirth.value).isMinor) {
    setFieldError("dateOfBirth", MINOR_MESSAGE);
  }
  if (!isProfileRole(role.value)) {
    setFieldError("role", "Choisissez votre profil");
  }
  if (!isProfileGender(gender.value)) {
    setFieldError("gender", "Choisissez une option");
  }
  if (!EMAIL_PATTERN.test(email.value.trim())) {
    setFieldError("email", "Adresse email invalide");
  }
  if (password.value.length < MIN_PASSWORD_LENGTH) {
    setFieldError("password", "Le mot de passe doit contenir au moins 12 caractères");
  }
  if (passwordConfirmation.value !== password.value) {
    setFieldError("passwordConfirmation", "Les mots de passe ne correspondent pas");
  }
}

async function submit(): Promise<void> {
  reset();
  validate();
  if (hasFieldErrors.value || !isProfileRole(role.value) || !isProfileGender(gender.value)) {
    return;
  }

  registration.save({
    firstName: firstName.value.trim(),
    lastName: lastName.value.trim(),
    dateOfBirth: dateOfBirth.value,
    role: role.value,
    gender: gender.value,
    email: email.value.trim(),
    password: password.value,
  });
  await router.push({ name: "profile-terms", query: route.query });
}
</script>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.form__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4);
}

.form__age {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.form__age:empty {
  display: none;
}

.form__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}
</style>
