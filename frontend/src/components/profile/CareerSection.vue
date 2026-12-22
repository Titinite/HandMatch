<template>
  <section class="career" aria-labelledby="career-title">
    <h2 id="career-title">Carrière</h2>
    <p class="career__intro">
      Les clubs où vous avez joué ou officié. Chaque modification est enregistrée immédiatement.
    </p>

    <p v-if="state === 'loading'" role="status">Chargement de la carrière…</p>

    <div v-else-if="state === 'error'" class="career__block">
      <p class="career__error" role="alert">
        Impossible de charger votre carrière. Réessayez dans un instant.
      </p>
      <BaseButton variant="outline" @click="load">Réessayer</BaseButton>
    </div>

    <template v-else>
      <p v-if="notice" class="career__notice" role="status">{{ notice }}</p>
      <p v-if="listError" class="career__error" role="alert">{{ listError }}</p>

      <p v-if="store.entries.length === 0" class="career__empty">Aucun club renseigné.</p>
      <ul v-else class="career__list">
        <li v-for="entry in store.entries" :key="entry.id" class="career__item">
          <div v-if="pendingDeleteId === entry.id" class="career__confirm" role="group">
            <p>Supprimer « {{ entry.clubName }} » de votre carrière ?</p>
            <div class="career__actions">
              <BaseButton variant="outline" :disabled="isBusy" @click="confirmDelete(entry.id)">
                Confirmer la suppression
              </BaseButton>
              <BaseButton variant="ghost" @click="pendingDeleteId = null">Annuler</BaseButton>
            </div>
          </div>
          <template v-else>
            <p class="career__club">
              <strong>{{ entry.clubName }}</strong>
              <span class="career__period">{{ formatCareerPeriod(entry) }}</span>
            </p>
            <div class="career__actions">
              <BaseButton
                variant="ghost"
                :aria-label="`Modifier ${entry.clubName}`"
                @click="startEdit(entry)"
              >
                Modifier
              </BaseButton>
              <BaseButton
                variant="ghost"
                :aria-label="`Supprimer ${entry.clubName}`"
                @click="askDelete(entry.id)"
              >
                Supprimer
              </BaseButton>
            </div>
          </template>
        </li>
      </ul>

      <form v-if="canAdd || editingId" class="career__form" novalidate @submit.prevent="submit">
        <h3 ref="formTitle" tabindex="-1">
          {{ editingId ? "Modifier ce club" : "Ajouter un club" }}
        </h3>
        <BaseInput v-model="clubName" label="Nom du club" required :error="fieldErrors.clubName" />
        <div class="career__years">
          <BaseInput
            v-model="startYear"
            label="Année de début"
            inputmode="numeric"
            required
            :error="fieldErrors.startYear"
          />
          <BaseInput
            v-model="endYear"
            label="Année de fin"
            inputmode="numeric"
            hint="Laissez vide si vous y êtes actuellement."
            :error="fieldErrors.endYear"
          />
        </div>
        <p v-if="formError" class="career__error" role="alert">{{ formError }}</p>
        <div class="career__actions">
          <BaseButton type="submit" :disabled="isBusy">
            {{ editingId ? "Enregistrer" : "Ajouter" }}
          </BaseButton>
          <BaseButton v-if="editingId" variant="ghost" @click="cancelEdit">Annuler</BaseButton>
        </div>
      </form>
      <p v-else class="career__limit">
        Vous avez atteint le maximum de {{ MAX_CAREER_ENTRIES }} clubs. Supprimez-en un pour en
        ajouter.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import { useFormErrors } from "@/composables/useFormErrors";
import {
  formatCareerPeriod,
  MAX_CAREER_ENTRIES,
  MAX_CLUB_NAME_LENGTH,
  maxCareerYear,
  MIN_CAREER_YEAR,
} from "@/domain/career";
import { ApiError } from "@/services/api";
import { useCareerStore } from "@/stores/career";
import type { CareerEntry, CareerEntryInput } from "@/types/career";

type State = "loading" | "ready" | "error";

const store = useCareerStore();
const { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError } =
  useFormErrors();

const state = ref<State>("loading");
const clubName = ref("");
const startYear = ref("");
const endYear = ref("");
const editingId = ref<string | null>(null);
const pendingDeleteId = ref<string | null>(null);
const isBusy = ref(false);
const notice = ref("");
const listError = ref("");
const formTitle = ref<HTMLElement | null>(null);

const canAdd = computed(() => store.entries.length < MAX_CAREER_ENTRIES);

async function load(): Promise<void> {
  state.value = "loading";
  try {
    await store.refresh();
    state.value = "ready";
  } catch {
    state.value = "error";
  }
}

function resetForm(): void {
  reset();
  clubName.value = "";
  startYear.value = "";
  endYear.value = "";
  editingId.value = null;
}

function parseYear(value: string): number | null {
  return /^\d{4}$/.test(value.trim()) ? Number(value.trim()) : null;
}

function validateYear(field: "startYear" | "endYear", value: string, label: string): number | null {
  const year = parseYear(value);
  if (year === null) {
    setFieldError(field, `${label} doit comporter 4 chiffres`);
    return null;
  }
  if (year < MIN_CAREER_YEAR || year > maxCareerYear()) {
    setFieldError(
      field,
      `${label} doit être comprise entre ${String(MIN_CAREER_YEAR)} et ${String(maxCareerYear())}`,
    );
    return null;
  }
  return year;
}

// Validation de confort : le serveur reste la source de vérité.
function validate(): void {
  const name = clubName.value.trim();
  if (name === "") {
    setFieldError("clubName", "Le nom du club est requis");
  } else if (name.length > MAX_CLUB_NAME_LENGTH) {
    setFieldError(
      "clubName",
      `Le nom du club ne doit pas dépasser ${String(MAX_CLUB_NAME_LENGTH)} caractères`,
    );
  }

  const start = validateYear("startYear", startYear.value, "L'année de début");
  if (endYear.value.trim() !== "") {
    const end = validateYear("endYear", endYear.value, "L'année de fin");
    if (start !== null && end !== null && end < start) {
      setFieldError("endYear", "L'année de fin ne peut pas précéder l'année de début");
    }
  }
}

async function submit(): Promise<void> {
  reset();
  notice.value = "";
  listError.value = "";
  validate();
  if (hasFieldErrors.value) {
    return;
  }

  const input: CareerEntryInput = {
    clubName: clubName.value.trim(),
    startYear: Number(startYear.value),
    endYear: endYear.value.trim() === "" ? null : Number(endYear.value),
  };

  isBusy.value = true;
  try {
    if (editingId.value === null) {
      await store.add(input);
      notice.value = "Club ajouté.";
    } else {
      await store.replace(editingId.value, input);
      notice.value = "Club modifié.";
    }
    resetForm();
  } catch (error) {
    handleApiError(error);
  } finally {
    isBusy.value = false;
  }
}

async function startEdit(entry: CareerEntry): Promise<void> {
  resetForm();
  notice.value = "";
  listError.value = "";
  pendingDeleteId.value = null;
  editingId.value = entry.id;
  clubName.value = entry.clubName;
  startYear.value = String(entry.startYear);
  endYear.value = entry.endYear === null ? "" : String(entry.endYear);
  // Le focus sur le titre annonce le formulaire aux lecteurs d'écran.
  await nextTick();
  formTitle.value?.focus();
}

function cancelEdit(): void {
  resetForm();
}

function askDelete(id: string): void {
  notice.value = "";
  listError.value = "";
  pendingDeleteId.value = id;
}

async function confirmDelete(id: string): Promise<void> {
  isBusy.value = true;
  try {
    await store.remove(id);
    if (editingId.value === id) {
      resetForm();
    }
    notice.value = "Club supprimé.";
  } catch (error) {
    listError.value =
      error instanceof ApiError ? error.message : "Impossible de supprimer ce club. Réessayez.";
  } finally {
    pendingDeleteId.value = null;
    isBusy.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.career {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  margin-top: var(--space-8);
  padding-top: var(--space-6);
  border-top: 1px solid var(--color-line);
}

.career__intro,
.career__empty,
.career__limit {
  margin: 0;
  color: var(--color-ink-soft);
}

.career__block {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
}

.career__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}

.career__notice {
  margin: 0;
  font-weight: 600;
  color: var(--color-ok);
}

.career__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: 0;
  list-style: none;
}

.career__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.career__club {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin: 0;
}

.career__period {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  color: var(--color-ink-soft);
}

.career__confirm {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.career__confirm p {
  margin: 0;
}

.career__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.career__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.career__form h3 {
  margin: 0;
}

.career__years {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--space-4);
}
</style>
