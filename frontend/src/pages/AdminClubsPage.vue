<template>
  <div class="container">
    <p class="admin__kicker">Administration</p>
    <h1>Vérification des clubs</h1>

    <dl v-if="counts" class="admin__counters">
      <div class="admin__counter admin__counter--main">
        <dt>Clubs vérifiés</dt>
        <dd>{{ counts.verifie }}</dd>
      </div>
      <div class="admin__counter">
        <dt>En attente</dt>
        <dd>{{ counts.en_attente }}</dd>
      </div>
      <div class="admin__counter">
        <dt>Refusés</dt>
        <dd>{{ counts.refuse }}</dd>
      </div>
    </dl>

    <div class="admin__tabs" role="group" aria-label="Filtrer par statut">
      <BaseButton
        v-for="tab in TABS"
        :key="tab.status"
        :variant="status === tab.status ? 'primary' : 'ghost'"
        :aria-pressed="status === tab.status"
        @click="select(tab.status)"
      >
        {{ tab.label }} ({{ counts?.[tab.status] ?? 0 }})
      </BaseButton>
    </div>

    <p v-if="isLoading" role="status">Chargement…</p>
    <p v-else-if="loadError" class="admin__error" role="alert">{{ loadError }}</p>
    <p v-else-if="clubs.length === 0" role="status">Aucun club dans cette liste.</p>
    <div v-else class="admin__scroll">
      <table class="admin__table">
        <caption class="visually-hidden">
          Clubs
          {{
            status === "en_attente" ? "en attente de vérification" : "refusés"
          }}, du plus ancien au plus récent
        </caption>
        <thead>
          <tr>
            <th scope="col">Club</th>
            <th scope="col">Ville</th>
            <th scope="col">N° FFHB</th>
            <th scope="col">Demande du</th>
            <th scope="col">Ancienneté</th>
            <th v-if="status === 'en_attente'" scope="col">Échéance</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="club in clubs" :key="club.id">
            <th scope="row">
              <RouterLink :to="{ name: 'admin-club-detail', params: { id: club.id } }">
                {{ club.name }}
              </RouterLink>
            </th>
            <td>{{ club.city }}</td>
            <td>{{ club.ffhbNumber }}</td>
            <td>{{ formatDateTime(club.requestedAt) }}</td>
            <td>{{ formatAge(club.requestedAt, now) }}</td>
            <td v-if="status === 'en_attente'">
              <BaseBadge :tone="URGENCY_BADGES[club.urgency].tone">
                {{ URGENCY_BADGES[club.urgency].label }}
              </BaseBadge>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import { formatAge, formatDateTime, URGENCY_BADGES } from "@/domain/club-verification";
import { fetchClubs, fetchStats } from "@/services/admin-clubs";
import type { AdminClubSummary, ReviewStatus, StatusCounts } from "@/types/admin";

const TABS: { status: ReviewStatus; label: string }[] = [
  { status: "en_attente", label: "En attente" },
  { status: "refuse", label: "Refusés" },
];

const status = ref<ReviewStatus>("en_attente");
const clubs = ref<AdminClubSummary[]>([]);
const counts = ref<StatusCounts | null>(null);
const now = ref(new Date());
const isLoading = ref(true);
const loadError = ref("");
// Ignore la réponse d'un chargement périmé quand on change d'onglet rapidement.
let lastRequest = 0;

async function load(): Promise<void> {
  const request = ++lastRequest;
  isLoading.value = true;
  loadError.value = "";
  try {
    const [list, stats] = await Promise.all([fetchClubs(status.value), fetchStats()]);
    if (request !== lastRequest) {
      return;
    }
    clubs.value = list;
    counts.value = stats;
    now.value = new Date();
  } catch {
    if (request === lastRequest) {
      loadError.value = "Impossible de charger les clubs. Réessayez dans un instant.";
    }
  } finally {
    if (request === lastRequest) {
      isLoading.value = false;
    }
  }
}

function select(next: ReviewStatus): void {
  if (next === status.value) {
    return;
  }
  status.value = next;
  void load();
}

onMounted(load);
</script>

<style scoped>
.admin__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.admin__counters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin: 0 0 var(--space-6);
}

.admin__counter {
  min-width: 140px;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.admin__counter--main {
  border-color: var(--color-ok);
  background: var(--color-ok-bg);
}

.admin__counter dt {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.admin__counter dd {
  margin: var(--space-1) 0 0;
  font-size: var(--text-h3);
  font-weight: 700;
}

.admin__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.admin__scroll {
  overflow-x: auto;
}

.admin__table {
  width: 100%;
  border-collapse: collapse;
}

.admin__table th,
.admin__table td {
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-line);
  text-align: left;
  vertical-align: middle;
}

.admin__table thead th {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.admin__error {
  color: var(--color-refuse);
}
</style>
