<template>
  <div class="container profile">
    <RouterLink :to="{ name: 'club-status' }">← Retour au statut du club</RouterLink>
    <p class="profile__kicker">Espace club</p>
    <h1>Profil du club</h1>

    <p v-if="isLoading" role="status">Chargement…</p>
    <p v-else-if="loadError" class="profile__error" role="alert">{{ loadError }}</p>
    <p v-else-if="club.status === 'suspendu'" role="status">
      Votre club est suspendu : son profil ne peut pas être modifié.
    </p>
    <form v-else class="profile__form" novalidate @submit.prevent="submit">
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
        hint="Format 0000000"
        required
        :error="fieldErrors.ffhbNumber"
      />
      <p v-if="ffhbChanged" class="profile__warning" role="status">
        Modifier le numéro FFHB lance une nouvelle vérification : votre club ne sera plus visible
        des autres utilisateurs et vous ne pourrez plus publier d'offre jusqu'à la décision de
        HandMatch.
      </p>
      <BaseInput
        v-model="foundedOn"
        label="Date de création du club"
        type="date"
        hint="Facultatif"
        :error="fieldErrors.foundedOn"
      />
      <BaseInput
        v-model="contactEmail"
        label="Email de contact"
        type="email"
        autocomplete="email"
        hint="Cette adresse n'est pas votre identifiant de connexion."
        required
        :error="fieldErrors.contactEmail"
      />

      <p v-if="formError" class="profile__error" role="alert">{{ formError }}</p>
      <p v-if="success" class="profile__success" role="status">{{ success }}</p>

      <div v-if="isConfirming" class="profile__confirm" role="group" aria-label="Confirmation">
        <p class="profile__confirm-text">
          Vous allez changer le numéro FFHB de votre club. Il sera de nouveau vérifié avant d'être
          visible.
        </p>
        <div class="profile__actions">
          <BaseButton :disabled="isSubmitting" @click="confirm">
            Confirmer et relancer la vérification
          </BaseButton>
          <BaseButton variant="ghost" :disabled="isSubmitting" @click="isConfirming = false">
            Annuler
          </BaseButton>
        </div>
      </div>
      <BaseButton v-else type="submit" :disabled="isSubmitting">Enregistrer</BaseButton>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import CommuneField from "@/components/commune/CommuneField.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import { FFHB_NUMBER_PATTERN } from "@/domain/club";
import { useClubStore } from "@/stores/club";
import type { ClubProfilePatch, OwnClub } from "@/types/club";
import type { CommuneSuggestion } from "@/types/commune";

const MIN_TEXT_LENGTH = 2;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const club = useClubStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const name = ref("");
const commune = ref<CommuneSuggestion | null>(null);
const ffhbNumber = ref("");
const foundedOn = ref("");
const contactEmail = ref("");
const isLoading = ref(true);
const loadError = ref("");
const isSubmitting = ref(false);
const isConfirming = ref(false);
const success = ref("");

const ffhbChanged = computed(
  () => club.club !== null && ffhbNumber.value.trim() !== club.club.ffhbNumber,
);

function fillFrom(current: OwnClub): void {
  name.value = current.name;
  commune.value =
    current.communeId === null
      ? null
      : { id: current.communeId, name: current.city, postalCode: null, label: current.city };
  ffhbNumber.value = current.ffhbNumber;
  foundedOn.value = current.foundedOn ?? "";
  contactEmail.value = current.contactEmail;
}

/** Ne garde que les champs réellement modifiés par rapport au profil enregistré. */
function buildPatch(current: OwnClub): ClubProfilePatch {
  const patch: ClubProfilePatch = {};
  if (name.value.trim() !== current.name) {
    patch.name = name.value.trim();
  }
  if (commune.value !== null && commune.value.id !== current.communeId) {
    patch.communeId = commune.value.id;
  }
  if (ffhbNumber.value.trim() !== current.ffhbNumber) {
    patch.ffhbNumber = ffhbNumber.value.trim();
  }
  const founded = foundedOn.value === "" ? null : foundedOn.value;
  if (founded !== current.foundedOn) {
    patch.foundedOn = founded;
  }
  if (contactEmail.value.trim() !== current.contactEmail) {
    patch.contactEmail = contactEmail.value.trim();
  }
  return patch;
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
  if (foundedOn.value !== "" && foundedOn.value > new Date().toISOString().slice(0, 10)) {
    setFieldError("foundedOn", "La date de création ne peut pas être dans le futur");
  }
  if (!EMAIL_PATTERN.test(contactEmail.value.trim())) {
    setFieldError("contactEmail", "Adresse email invalide");
  }
}

async function save(patch: ClubProfilePatch): Promise<void> {
  isSubmitting.value = true;
  isConfirming.value = false;
  try {
    const updated = await club.updateProfile(patch);
    fillFrom(updated);
    success.value =
      patch.ffhbNumber === undefined
        ? "Profil enregistré."
        : "Profil enregistré. Votre club est de nouveau en cours de vérification.";
  } catch (error) {
    handleApiError(error);
  } finally {
    isSubmitting.value = false;
  }
}

async function submit(): Promise<void> {
  reset();
  success.value = "";
  const current = club.club;
  if (current === null) {
    return;
  }
  validate();
  if (hasFieldErrors.value) {
    return;
  }

  const patch = buildPatch(current);
  if (Object.keys(patch).length === 0) {
    success.value = "Aucune modification à enregistrer.";
    return;
  }
  // Changer le numéro FFHB rouvre la vérification : confirmation explicite avant l'envoi.
  if (patch.ffhbNumber !== undefined) {
    isConfirming.value = true;
    return;
  }
  await save(patch);
}

async function confirm(): Promise<void> {
  const current = club.club;
  if (current !== null) {
    await save(buildPatch(current));
  }
}

// Relit toujours le profil : le statut ou les champs ont pu changer côté serveur.
onMounted(async () => {
  try {
    await club.refresh();
    if (club.club) {
      fillFrom(club.club);
    }
  } catch {
    loadError.value = "Impossible de charger le profil du club. Réessayez dans un instant.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<style scoped>
.profile {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  align-items: flex-start;
}

.profile > * {
  max-width: 560px;
}

.profile__kicker {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.profile__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
}

.profile__warning {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-left: 6px solid var(--color-warn);
  border-radius: var(--radius-card);
  background: var(--color-warn-bg);
}

.profile__confirm {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-warn);
  border-radius: var(--radius-card);
  background: var(--color-warn-bg);
}

.profile__confirm-text {
  margin: 0;
  font-weight: 600;
}

.profile__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.profile__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}

.profile__success {
  margin: 0;
  font-weight: 600;
  color: var(--color-ok);
}
</style>
