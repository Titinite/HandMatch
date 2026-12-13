<template>
  <section class="banner" :class="`banner--${content.tone}`" role="status">
    <h2 class="banner__title">{{ content.title }}</h2>
    <p class="banner__text">{{ content.text }}</p>
    <p v-if="note" class="banner__note"><strong>Motif :</strong> {{ note }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { STATUS_CONTENT } from "@/domain/club-status";
import type { VerificationStatus } from "@/types/club";

const props = withDefaults(defineProps<{ status: VerificationStatus; note?: string | null }>(), {
  note: null,
});

const content = computed(() => STATUS_CONTENT[props.status]);
</script>

<style scoped>
.banner {
  padding: var(--space-4) var(--space-6);
  border: 1px solid var(--color-line);
  border-left-width: 6px;
  border-radius: var(--radius-card);
  color: var(--color-ink);
}

.banner--ok {
  border-color: var(--color-ok);
  background: var(--color-ok-bg);
}

.banner--warn {
  border-color: var(--color-warn);
  background: var(--color-warn-bg);
}

.banner--refuse {
  border-color: var(--color-refuse);
  background: var(--color-refuse-bg);
}

.banner__title {
  margin: 0 0 var(--space-2);
  font-size: var(--text-h3);
}

.banner__text,
.banner__note {
  margin: 0;
}

.banner__note {
  margin-top: var(--space-3);
}
</style>
