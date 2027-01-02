<template>
  <div class="container edit">
    <p class="edit__kicker">Mon profil</p>
    <h1>Modifier mon profil</h1>
    <p v-if="current">
      <RouterLink :to="{ name: 'profile-public', params: { slug: current.slug } }">
        Voir mon profil tel que les clubs le voient
      </RouterLink>
    </p>

    <p v-if="isLoading" role="status">Chargement…</p>
    <p v-else-if="loadError" class="edit__error" role="alert">{{ loadError }}</p>
    <form v-else-if="current" class="edit__form" novalidate @submit.prevent="submit">
      <p class="edit__age">
        Âge : {{ current.age }} ans. Il est calculé à partir de votre date de naissance et ne peut
        pas être modifié ici.
      </p>

      <div class="edit__row">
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
        v-model="phone"
        label="Téléphone mobile"
        type="tel"
        autocomplete="tel"
        hint="Facultatif. Numéro de mobile français (06 ou 07)."
        :error="fieldErrors.phone"
      />
      <BaseSelect
        v-model="gender"
        label="Genre"
        :options="PROFILE_GENDER_OPTIONS"
        :error="fieldErrors.gender"
      />
      <CommuneField v-model="commune" label="Ville" :error="fieldErrors.communeId" />
      <BaseInput
        v-model="mobilityKm"
        label="Mobilité (km)"
        inputmode="numeric"
        hint="Distance maximale que vous acceptez de parcourir, de 0 à 200 km."
        required
        :error="fieldErrors.mobilityKm"
      />
      <BaseCheckboxGroup
        v-if="isPlayer"
        v-model="positions"
        legend="Poste(s)"
        :options="POSITION_OPTIONS"
        :error="listError('positions')"
      />
      <BaseCheckboxGroup
        v-model="soughtLevels"
        legend="Niveau(x) recherché(s)"
        :options="CLUB_LEVEL_OPTIONS"
        :error="listError('soughtLevels')"
      />
      <BaseTextarea
        v-model="about"
        label="À propos"
        :maxlength="ABOUT_MAX_LENGTH"
        :hint="`${String(about.length)} / ${String(ABOUT_MAX_LENGTH)} caractères`"
        :error="fieldErrors.about"
      />
      <BaseSwitch
        v-model="isAvailable"
        label="En recherche active"
        hint="Les clubs voient que vous êtes disponible dès maintenant."
      />

      <p v-if="formError" class="edit__error" role="alert">{{ formError }}</p>
      <p v-if="success" class="edit__success" role="status">{{ success }}</p>
      <BaseButton type="submit" :disabled="isSubmitting">Enregistrer</BaseButton>
    </form>
    <CareerSection v-if="current" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCheckboxGroup from "@/components/base/BaseCheckboxGroup.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import BaseSelect from "@/components/base/BaseSelect.vue";
import BaseSwitch from "@/components/base/BaseSwitch.vue";
import BaseTextarea from "@/components/base/BaseTextarea.vue";
import CommuneField from "@/components/commune/CommuneField.vue";
import CareerSection from "@/components/profile/CareerSection.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import { CLUB_LEVEL_OPTIONS } from "@/domain/club";
import { formatFrenchMobile, normalizeFrenchMobile } from "@/domain/phone";
import {
  ABOUT_MAX_LENGTH,
  isProfileGender,
  MOBILITY_MAX_KM,
  POSITION_OPTIONS,
  PROFILE_GENDER_OPTIONS,
} from "@/domain/profile";
import { useOwnProfileStore } from "@/stores/own-profile";
import type { CommuneSuggestion } from "@/types/commune";
import type { OwnProfile, OwnProfilePatch } from "@/types/profile";

const store = useOwnProfileStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const firstName = ref("");
const lastName = ref("");
const gender = ref<string>("non_precise");
const phone = ref("");
const commune = ref<CommuneSuggestion | null>(null);
const mobilityKm = ref("");
const positions = ref<string[]>([]);
const soughtLevels = ref<string[]>([]);
const about = ref("");
const isAvailable = ref(false);

const isLoading = ref(true);
const loadError = ref("");
const isSubmitting = ref(false);
const success = ref("");

const current = computed(() => store.profile);
const isPlayer = computed(() => current.value?.role === "joueur");

function fillFrom(profile: OwnProfile): void {
  firstName.value = profile.firstName;
  lastName.value = profile.lastName;
  gender.value = profile.gender;
  phone.value = profile.phone === null ? "" : formatFrenchMobile(profile.phone);
  commune.value =
    profile.communeId === null || profile.city === null
      ? null
      : { id: profile.communeId, name: profile.city, postalCode: null, label: profile.city };
  mobilityKm.value = String(profile.mobilityKm);
  positions.value = [...profile.positions];
  soughtLevels.value = [...profile.soughtLevels];
  about.value = profile.about ?? "";
  isAvailable.value = profile.isAvailable;
}

function sameItems(left: string[], right: string[]): boolean {
  return [...left].sort().join("|") === [...right].sort().join("|");
}

/** Le serveur désigne l'élément fautif d'une liste (« positions.0 ») : on l'affiche sous la liste. */
function listError(field: string): string | undefined {
  const entry = Object.entries(fieldErrors.value).find(
    ([key]) => key === field || key.startsWith(`${field}.`),
  );
  return entry?.[1];
}

/** Ne garde que les champs réellement modifiés par rapport au profil enregistré. */
function buildPatch(profile: OwnProfile): OwnProfilePatch {
  const patch: OwnProfilePatch = {};
  if (firstName.value.trim() !== profile.firstName) {
    patch.firstName = firstName.value.trim();
  }
  if (lastName.value.trim() !== profile.lastName) {
    patch.lastName = lastName.value.trim();
  }
  if (gender.value !== profile.gender && isProfileGender(gender.value)) {
    patch.gender = gender.value;
  }
  const normalizedPhone = phone.value.trim() === "" ? null : normalizeFrenchMobile(phone.value);
  if (normalizedPhone !== profile.phone) {
    patch.phone = normalizedPhone;
  }
  if (commune.value !== null && commune.value.id !== profile.communeId) {
    patch.communeId = commune.value.id;
  }
  if (Number(mobilityKm.value) !== profile.mobilityKm) {
    patch.mobilityKm = Number(mobilityKm.value);
  }
  if (isPlayer.value && !sameItems(positions.value, profile.positions)) {
    patch.positions = [...positions.value];
  }
  if (!sameItems(soughtLevels.value, profile.soughtLevels)) {
    patch.soughtLevels = [...soughtLevels.value];
  }
  const nextAbout = about.value.trim() === "" ? null : about.value.trim();
  if (nextAbout !== profile.about) {
    patch.about = nextAbout;
  }
  if (isAvailable.value !== profile.isAvailable) {
    patch.isAvailable = isAvailable.value;
  }
  return patch;
}

// Validation de confort : le serveur reste la source de vérité.
function validate(): void {
  if (firstName.value.trim() === "") {
    setFieldError("firstName", "Prénom requis");
  }
  if (lastName.value.trim() === "") {
    setFieldError("lastName", "Nom requis");
  }
  if (phone.value.trim() !== "" && normalizeFrenchMobile(phone.value) === null) {
    setFieldError("phone", "Numéro de mobile français invalide (06 ou 07)");
  }
  const km = mobilityKm.value.trim();
  if (!/^\d+$/.test(km) || Number(km) > MOBILITY_MAX_KM) {
    setFieldError(
      "mobilityKm",
      `La mobilité doit être un nombre entier de 0 à ${String(MOBILITY_MAX_KM)} km`,
    );
  }
  if (about.value.length > ABOUT_MAX_LENGTH) {
    setFieldError(
      "about",
      `La présentation ne doit pas dépasser ${String(ABOUT_MAX_LENGTH)} caractères`,
    );
  }
}

async function submit(): Promise<void> {
  reset();
  success.value = "";
  const profile = current.value;
  if (profile === null) {
    return;
  }
  validate();
  if (hasFieldErrors.value) {
    return;
  }

  const patch = buildPatch(profile);
  if (Object.keys(patch).length === 0) {
    success.value = "Aucune modification à enregistrer.";
    return;
  }

  isSubmitting.value = true;
  try {
    fillFrom(await store.update(patch));
    success.value = "Profil enregistré.";
  } catch (error) {
    handleApiError(error);
  } finally {
    isSubmitting.value = false;
  }
}

// Relit toujours le profil : il a pu changer côté serveur.
onMounted(async () => {
  try {
    fillFrom(await store.refresh());
  } catch {
    loadError.value = "Impossible de charger votre profil. Réessayez dans un instant.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<style scoped>
.edit {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  align-items: flex-start;
}

.edit > * {
  max-width: 640px;
}

.edit__kicker {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.edit__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
}

.edit__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4);
}

.edit__age {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.edit__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}

.edit__success {
  margin: 0;
  font-weight: 600;
  color: var(--color-ok);
}
</style>
