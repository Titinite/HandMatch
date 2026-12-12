<template>
  <fieldset class="teams" :aria-describedby="describedBy">
    <legend class="teams__legend">Équipes et niveaux</legend>
    <p :id="hintId" class="teams__hint">
      Ajoutez chaque équipe de votre club avec son niveau et son genre (une équipe masculine et une
      équipe féminine au même niveau comptent pour deux).
    </p>

    <ul class="teams__list">
      <li v-for="(team, index) in model" :key="team.id" class="teams__row">
        <BaseSelect
          :model-value="team.level"
          :label="`Niveau de l'équipe ${index + 1}`"
          placeholder="Choisir un niveau"
          :options="CLUB_LEVEL_OPTIONS"
          required
          @update:model-value="update(index, { level: $event })"
        />
        <BaseSelect
          :model-value="team.gender"
          :label="`Genre de l'équipe ${index + 1}`"
          placeholder="Choisir un genre"
          :options="CLUB_GENDER_OPTIONS"
          required
          @update:model-value="update(index, { gender: $event })"
        />
        <BaseButton
          variant="ghost"
          :disabled="model.length === 1"
          :aria-label="`Retirer l'équipe ${index + 1}`"
          @click="remove(index)"
        >
          Retirer
        </BaseButton>
      </li>
    </ul>

    <BaseButton variant="outline" @click="add">Ajouter une équipe</BaseButton>
    <p v-if="error" :id="errorId" class="teams__error" role="alert">{{ error }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseSelect from "@/components/base/BaseSelect.vue";
import { CLUB_GENDER_OPTIONS, CLUB_LEVEL_OPTIONS } from "@/domain/club";
import type { TeamDraft } from "@/types/club";

const props = withDefaults(defineProps<{ error?: string }>(), { error: undefined });

const model = defineModel<TeamDraft[]>({ required: true });
const id = useId();
const hintId = `${id}-hint`;
const errorId = `${id}-error`;
const describedBy = computed(() => (props.error ? `${hintId} ${errorId}` : hintId));

function update(index: number, patch: Partial<Omit<TeamDraft, "id">>): void {
  model.value = model.value.map((team, position) =>
    position === index ? { ...team, ...patch } : team,
  );
}

function add(): void {
  const nextId = Math.max(0, ...model.value.map((team) => team.id)) + 1;
  model.value = [...model.value, { id: nextId, level: "", gender: "" }];
}

function remove(index: number): void {
  model.value = model.value.filter((_, position) => position !== index);
}
</script>

<style scoped>
.teams {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  border: none;
}

.teams__legend {
  padding: 0;
  font-size: var(--text-small);
  font-weight: 600;
}

.teams__hint {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.teams__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.teams__row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: var(--space-3);
  align-items: end;
}

.teams__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}

@media (max-width: 560px) {
  .teams__row {
    grid-template-columns: 1fr;
  }
}
</style>
