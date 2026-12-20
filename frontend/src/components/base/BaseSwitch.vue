<template>
  <label class="switch">
    <input
      v-model="model"
      class="switch__input"
      type="checkbox"
      role="switch"
      :aria-describedby="hint ? hintId : undefined"
    />
    <span class="switch__track" aria-hidden="true"></span>
    <span class="switch__text">
      <span class="switch__label">{{ label }}</span>
      <span v-if="hint" :id="hintId" class="switch__hint">{{ hint }}</span>
    </span>
  </label>
</template>

<script setup lang="ts">
import { useId } from "vue";

withDefaults(defineProps<{ label: string; hint?: string }>(), { hint: undefined });

const model = defineModel<boolean>({ required: true });
const hintId = `${useId()}-hint`;
</script>

<style scoped>
.switch {
  position: relative;
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
  cursor: pointer;
}

/* Le champ reste dans l'arbre d'accessibilité et au clavier ; seul son rendu est remplacé. */
.switch__input {
  position: absolute;
  opacity: 0;
  width: 44px;
  height: 24px;
  margin: 0;
  cursor: pointer;
}

.switch__track {
  position: relative;
  flex: none;
  width: 44px;
  height: 24px;
  border-radius: var(--radius-pill);
  background: var(--color-line);
  transition: background 0.15s;
}

.switch__track::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--color-surface);
  transition: transform 0.15s;
}

.switch__input:checked + .switch__track {
  background: var(--color-orange-dark);
}

.switch__input:checked + .switch__track::after {
  transform: translateX(20px);
}

.switch__input:focus-visible + .switch__track {
  outline: 2px solid var(--color-ink);
  outline-offset: 2px;
}

.switch__text {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.switch__label {
  font-weight: 600;
}

.switch__hint {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

@media (prefers-reduced-motion: reduce) {
  .switch__track,
  .switch__track::after {
    transition: none;
  }
}
</style>
