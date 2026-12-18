<template>
  <div class="field">
    <label class="field__label" :for="inputId">{{ label }}</label>
    <div class="combo">
      <input
        :id="inputId"
        class="field__input"
        :class="{ 'field__input--error': error }"
        type="text"
        role="combobox"
        autocomplete="off"
        aria-autocomplete="list"
        :aria-expanded="isOpen ? 'true' : 'false'"
        :aria-controls="listId"
        :aria-activedescendant="activeOptionId"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :required="required"
        :value="text"
        @input="onInput"
        @keydown="onKeydown"
        @blur="close"
      />
      <ul v-show="isOpen" :id="listId" class="combo__list" role="listbox" :aria-label="label">
        <li
          v-for="(option, index) in options"
          :id="optionId(index)"
          :key="`${option.id}-${option.postalCode ?? ''}`"
          class="combo__option"
          :class="{ 'combo__option--active': index === activeIndex }"
          role="option"
          :aria-selected="index === activeIndex ? 'true' : 'false'"
          @mousedown.prevent="select(option)"
        >
          {{ option.label }}
        </li>
      </ul>
    </div>
    <p v-if="hint" :id="hintId" class="field__hint">{{ hint }}</p>
    <p v-if="showEmpty" class="field__hint">Aucune commune trouvée.</p>
    <p v-if="hasFailed" class="field__error" role="alert">
      Impossible de charger les communes. Réessayez.
    </p>
    <p v-if="error" :id="errorId" class="field__error" role="alert">{{ error }}</p>
    <p class="visually-hidden" role="status">{{ announcement }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from "vue";

import { searchCommunes } from "@/services/communes";
import type { CommuneSuggestion } from "@/types/commune";

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;

const props = withDefaults(
  defineProps<{
    label: string;
    hint?: string;
    required?: boolean;
    error?: string;
  }>(),
  { hint: undefined, required: false, error: undefined },
);

/** Commune choisie dans la liste, `null` tant qu'aucune suggestion n'est sélectionnée. */
const model = defineModel<CommuneSuggestion | null>({ required: true });

const inputId = useId();
const listId = `${inputId}-list`;
const hintId = `${inputId}-hint`;
const errorId = `${inputId}-error`;

const text = ref(model.value?.label ?? "");
const options = ref<CommuneSuggestion[]>([]);
const isOpen = ref(false);
const activeIndex = ref(-1);
const hasSearched = ref(false);
const hasFailed = ref(false);

let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | undefined;

const activeOptionId = computed(() =>
  activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined,
);
const showEmpty = computed(
  () => hasSearched.value && !hasFailed.value && options.value.length === 0 && model.value === null,
);
const describedBy = computed(() => {
  const ids = [props.hint ? hintId : null, props.error ? errorId : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
});
const announcement = computed(() => {
  if (isOpen.value && options.value.length > 0) {
    return `${String(options.value.length)} commune(s) disponible(s), utilisez les flèches pour choisir.`;
  }
  return showEmpty.value ? "Aucune commune trouvée." : "";
});

// Le parent peut préremplir ou changer la valeur (chargement du profil) : le texte suit.
watch(model, (value) => {
  if (value !== null) {
    text.value = value.label;
  }
});

function optionId(index: number): string {
  return `${inputId}-option-${String(index)}`;
}

function cancelPending(): void {
  clearTimeout(timer);
  controller?.abort();
  controller = undefined;
}

function close(): void {
  isOpen.value = false;
  activeIndex.value = -1;
}

async function runSearch(query: string): Promise<void> {
  const current = new AbortController();
  controller = current;
  try {
    const result = await searchCommunes(query, current.signal);
    if (current.signal.aborted) {
      return;
    }
    options.value = result;
    activeIndex.value = -1;
    isOpen.value = result.length > 0;
    hasSearched.value = true;
  } catch {
    if (current.signal.aborted) {
      return;
    }
    options.value = [];
    isOpen.value = false;
    hasFailed.value = true;
  }
}

function onInput(event: Event): void {
  text.value = (event.target as HTMLInputElement).value;
  // Modifier le texte annule le choix : il faut sélectionner une suggestion.
  if (model.value !== null) {
    model.value = null;
  }
  hasSearched.value = false;
  hasFailed.value = false;
  cancelPending();

  const query = text.value.trim();
  if (query.length < MIN_QUERY_LENGTH) {
    options.value = [];
    close();
    return;
  }
  timer = setTimeout(() => {
    void runSearch(query);
  }, DEBOUNCE_MS);
}

function select(option: CommuneSuggestion): void {
  model.value = option;
  text.value = option.label;
  close();
}

function move(step: 1 | -1): void {
  const count = options.value.length;
  if (count === 0) {
    return;
  }
  if (!isOpen.value) {
    isOpen.value = true;
  }
  if (activeIndex.value === -1) {
    activeIndex.value = step === 1 ? 0 : count - 1;
    return;
  }
  activeIndex.value = (activeIndex.value + step + count) % count;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    move(1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    move(-1);
  } else if (event.key === "Enter" && isOpen.value && activeIndex.value >= 0) {
    // Choisit la suggestion active au lieu d'envoyer le formulaire.
    event.preventDefault();
    const option = options.value[activeIndex.value];
    if (option) {
      select(option);
    }
  } else if (event.key === "Escape" && isOpen.value) {
    event.preventDefault();
    close();
  }
}

onBeforeUnmount(cancelPending);
</script>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.field__label {
  font-size: var(--text-small);
  font-weight: 600;
}

.combo {
  position: relative;
}

.field__input {
  width: 100%;
  padding: 10px var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-input);
  background: var(--color-surface);
  color: var(--color-ink);
  font-family: var(--font-body);
  font-size: 0.875rem;
}

.field__input--error {
  border-color: var(--color-refuse);
}

.combo__list {
  position: absolute;
  inset-inline: 0;
  z-index: 10;
  max-height: 16rem;
  margin: var(--space-1) 0 0;
  padding: var(--space-1);
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-input);
  background: var(--color-surface);
}

.combo__option {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-input);
  font-size: var(--text-small);
  cursor: pointer;
}

.combo__option--active,
.combo__option:hover {
  background: var(--color-panel);
}

.combo__option--active {
  outline: 2px solid var(--color-ink);
  outline-offset: -2px;
}

.field__hint {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.field__error {
  margin: 0;
  font-size: var(--text-small);
  color: var(--color-refuse);
}
</style>
