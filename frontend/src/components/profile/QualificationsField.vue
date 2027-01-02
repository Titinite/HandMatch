<template>
  <fieldset class="qualifications" :aria-describedby="error ? errorId : undefined">
    <legend class="qualifications__legend">Qualifications et diplômes</legend>
    <p class="qualifications__hint">
      Facultatif, {{ QUALIFICATIONS_MAX }} au maximum. Ces informations sont déclaratives : elles ne
      sont pas vérifiées.
    </p>
    <ul v-if="model.length > 0" class="qualifications__list">
      <li v-for="(row, index) in model" :key="index" class="qualifications__row">
        <BaseInput
          :model-value="row.title"
          :label="`Intitulé (${String(index + 1)})`"
          @update:model-value="update(index, { title: $event })"
        />
        <BaseInput
          :model-value="row.year"
          :label="`Année (${String(index + 1)})`"
          inputmode="numeric"
          @update:model-value="update(index, { year: $event })"
        />
        <BaseButton
          type="button"
          variant="ghost"
          :aria-label="`Retirer la qualification ${String(index + 1)}`"
          @click="remove(index)"
        >
          Retirer
        </BaseButton>
      </li>
    </ul>
    <BaseButton
      type="button"
      variant="outline"
      :disabled="model.length >= QUALIFICATIONS_MAX"
      @click="add"
    >
      Ajouter une qualification
    </BaseButton>
    <p v-if="error" :id="errorId" class="qualifications__error" role="alert">{{ error }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import type { QualificationRow } from "@/domain/profile-staff";
import { QUALIFICATIONS_MAX } from "@/domain/profile-staff";

defineProps<{ error?: string }>();

const model = defineModel<QualificationRow[]>({ required: true });
const id = useId();
const errorId = computed(() => `${id}-error`);

function update(index: number, change: Partial<QualificationRow>): void {
  model.value = model.value.map((row, position) =>
    position === index ? { ...row, ...change } : row,
  );
}

function add(): void {
  model.value = [...model.value, { title: "", year: "" }];
}

function remove(index: number): void {
  model.value = model.value.filter((_row, position) => position !== index);
}
</script>

<style scoped>
.qualifications {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}

.qualifications__legend {
  padding: 0;
  font-size: var(--text-small);
  font-weight: 600;
}

.qualifications__hint {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.qualifications__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.qualifications__row {
  display: grid;
  grid-template-columns: 2fr 1fr auto;
  align-items: end;
  gap: var(--space-3);
}

.qualifications__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}
</style>
