<template>
  <AuthPageLayout title="Connexion">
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
        autocomplete="current-password"
        required
        :error="fieldErrors.password"
      />
      <p v-if="formError" class="form__error" role="alert">{{ formError }}</p>
      <BaseButton type="submit" :disabled="isSubmitting">Se connecter</BaseButton>
    </form>

    <template #alternative>
      Pas encore de compte ?
      <RouterLink :to="{ name: 'profile-register', query: route.query }"
        >Créer un compte</RouterLink
      >
    </template>
  </AuthPageLayout>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import AuthPageLayout from "@/components/auth/AuthPageLayout.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import { safeRedirect } from "@/router/guards";
import { useAuthStore } from "@/stores/auth";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const email = ref("");
const password = ref("");
const isSubmitting = ref(false);

async function submit(): Promise<void> {
  reset();
  if (email.value.trim() === "") {
    setFieldError("email", "Adresse email requise");
  }
  if (password.value === "") {
    setFieldError("password", "Mot de passe requis");
  }
  if (hasFieldErrors.value) {
    return;
  }

  isSubmitting.value = true;
  try {
    await auth.login({ email: email.value.trim(), password: password.value });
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
