<template>
  <section aria-labelledby="verification-history-title">
    <h2 id="verification-history-title" class="history__title">Historique des décisions</h2>
    <p v-if="events.length === 0">Aucune décision enregistrée.</p>
    <ol v-else class="history__list">
      <li v-for="event in events" :key="event.id" class="history__item">
        <p class="history__head">
          <BaseBadge :tone="EVENT_TONES[event.decision]">
            {{ EVENT_LABELS[event.decision] }}
          </BaseBadge>
          <time :datetime="event.createdAt">{{ formatDateTime(event.createdAt) }}</time>
        </p>
        <p class="history__meta">
          Par {{ event.reviewerEmail ?? "un compte supprimé" }} · statut précédent :
          {{ STATUS_BADGES[event.previousStatus].label }}
        </p>
        <p v-if="event.note" class="history__note">
          <strong>{{ event.decision === "refuse" ? "Motif :" : "Détail :" }}</strong>
          {{ event.note }}
        </p>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import BaseBadge from "@/components/base/BaseBadge.vue";
import {
  EVENT_LABELS,
  EVENT_TONES,
  formatDateTime,
  STATUS_BADGES,
} from "@/domain/club-verification";
import type { VerificationEvent } from "@/types/admin";

defineProps<{ events: VerificationEvent[] }>();
</script>

<style scoped>
.history__title {
  font-size: var(--text-h3);
}

.history__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.history__item {
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.history__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  margin: 0;
}

.history__meta,
.history__note {
  margin: var(--space-2) 0 0;
  font-size: var(--text-small);
}

.history__meta {
  color: var(--color-ink-soft);
}
</style>
