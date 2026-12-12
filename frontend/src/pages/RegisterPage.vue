<template>
  <AuthPageLayout title="Créer un compte">
    <form class="form" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="email"
        label="Adresse email"
        type="email"
        autocomplete="email"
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
      <BaseSelect
        v-model="role"
        label="Type de compte"
        placeholder="Choisir un type de compte"
        :options="REGISTRATION_ROLE_OPTIONS"
        required
        :error="fieldErrors.role"
      />
      <p v-if="formError" class="form__error" role="alert">{{ formError }}</p>
      <BaseButton type="submit" :disabled="isSubmitting">Créer mon compte</BaseButton>
    </form>

    <template #alternative>
      Déjà inscrit ?
      <RouterLink :to="{ name: 'login', query: route.query }">Se connecter</RouterLink>
      <br />
      Vous représentez un club ?
      <RouterLink :to="{ name: 'club-register' }">Inscrire mon club</RouterLink>
    </template>
  </AuthPageLayout>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import AuthPageLayout from "@/components/auth/AuthPageLayout.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import BaseSelect from "@/components/base/BaseSelect.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import type { SelfRegistrableRole } from "@/domain/roles";
import { REGISTRATION_ROLE_OPTIONS, SELF_REGISTRABLE_ROLES } from "@/domain/roles";
import { safeRedirect } from "@/router/guards";
import { useAuthStore } from "@/stores/auth";

const MIN_PASSWORD_LENGTH = 12;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const email = ref("");
const password = ref("");
const role = ref("");
const isSubmitting = ref(false);

function isRegistrableRole(value: string): value is SelfRegistrableRole {
  return (SELF_REGISTRABLE_ROLES as readonly string[]).includes(value);
}

// Validation de confort : le serveur reste la source de vérité.
function validate(): void {
  if (!EMAIL_PATTERN.test(email.value.trim())) {
    setFieldError("email", "Adresse email invalide");
  }
  if (password.value.length < MIN_PASSWORD_LENGTH) {
    setFieldError("password", "Le mot de passe doit contenir au moins 12 caractères");
  }
  if (!isRegistrableRole(role.value)) {
    setFieldError("role", "Choisis un type de compte");
  }
}

async function submit(): Promise<void> {
  reset();
  validate();
  if (hasFieldErrors.value || !isRegistrableRole(role.value)) {
    return;
  }

  isSubmitting.value = true;
  try {
    await auth.register({ email: email.value.trim(), password: password.value, role: role.value });
    await router.push(safeRedirect(route.query.redirect));
  } catch (error) {
    handleApiError(error);
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<style scoped>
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
