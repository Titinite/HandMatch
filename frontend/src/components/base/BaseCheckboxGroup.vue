<template>
  <fieldset class="group" :aria-describedby="describedBy">
    <legend class="group__legend">{{ legend }}</legend>
    <p v-if="hint" :id="hintId" class="group__hint">{{ hint }}</p>
    <div class="group__options">
      <label v-for="option in options" :key="option.value" class="group__option">
        <input v-model="model" type="checkbox" :value="option.value" />
        <span>{{ option.label }}</span>
      </label>
    </div>
    <p v-if="error" :id="errorId" class="group__error" role="alert">{{ error }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";

const props = withDefaults(
  defineProps<{
    legend: string;
    options: { value: string; label: string }[];
    hint?: string;
    error?: string;
  }>(),
  { hint: undefined, error: undefined },
);

const model = defineModel<string[]>({ required: true });
const id = useId();
const errorId = computed(() => `${id}-error`);
const hintId = computed(() => `${id}-hint`);
const describedBy = computed(() => {
  const ids = [props.hint ? hintId.value : null, props.error ? errorId.value : null].filter(
    Boolean,
  );
  return ids.length > 0 ? ids.join(" ") : undefined;
});
</script>

<style scoped>
.group {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}

.group__legend {
  padding: 0;
  font-size: var(--text-small);
  font-weight: 600;
}

.group__options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-6);
}

.group__option {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  cursor: pointer;
}

.group__hint {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.group__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}
</style>
