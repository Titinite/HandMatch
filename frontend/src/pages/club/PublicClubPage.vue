<template>
  <div class="container club-page">
    <p v-if="state === 'loading'" role="status">Chargement de la fiche du club…</p>

    <section v-else-if="state === 'not-found'" class="club-page__message">
      <p class="club-page__kicker">Erreur 404</p>
      <h1>Club introuvable</h1>
      <p>Ce club n'existe pas ou sa fiche n'est pas publique.</p>
      <RouterLink :to="{ name: 'home' }">Retour à l'accueil</RouterLink>
    </section>

    <section v-else-if="state === 'error'" class="club-page__message">
      <p class="club-page__error" role="alert">
        Impossible de charger la fiche du club. Réessayez dans un instant.
      </p>
      <BaseButton variant="outline" @click="load(slug)">Réessayer</BaseButton>
    </section>

    <template v-else-if="club">
      <header class="club-page__header">
        <img
          v-if="club.logoUrl"
          class="club-page__logo"
          :src="club.logoUrl"
          :alt="`Logo de ${club.name}`"
        />
        <span v-else class="club-page__logo club-page__logo--default" aria-hidden="true">
          {{ initial }}
        </span>
        <div>
          <h1>{{ club.name }}</h1>
          <p class="club-page__place">{{ place }}</p>
          <p class="club-page__verification">
            <BaseBadge tone="accepted">Club vérifié FFHB</BaseBadge>
            <span class="club-page__ffhb">N° d'affiliation {{ club.ffhbNumber }}</span>
          </p>
        </div>
      </header>

      <dl class="club-page__stats" aria-label="Le club en chiffres">
        <div class="club-page__stat">
          <dt>Équipes</dt>
          <dd>{{ club.stats.teamCount }}</dd>
        </div>
        <div class="club-page__stat">
          <dt>Niveaux</dt>
          <dd>{{ club.stats.levelCount }}</dd>
        </div>
        <div class="club-page__stat">
          <dt>Existence</dt>
          <dd>{{ yearsLabel }}</dd>
        </div>
        <div class="club-page__stat">
          <dt>Offres actives</dt>
          <dd>{{ club.stats.activeOffers }}</dd>
        </div>
        <div class="club-page__stat">
          <dt>Membres inscrits</dt>
          <dd>{{ club.stats.members }}</dd>
        </div>
      </dl>

      <section class="club-page__section" aria-labelledby="teams-title">
        <h2 id="teams-title">Équipes et niveaux</h2>
        <ul class="club-page__teams">
          <li v-for="team in club.teams" :key="team.name">{{ team.name }}</li>
        </ul>
      </section>

      <section class="club-page__section" aria-labelledby="offers-title">
        <h2 id="offers-title">Offres de recrutement actives</h2>
        <p v-if="club.stats.activeOffers === 0">Aucune offre de recrutement pour le moment.</p>
        <p v-else>La liste des offres arrive bientôt.</p>
      </section>

      <section class="club-page__section club-page__actions">
        <BaseButton variant="ghost" disabled aria-describedby="report-hint">
          Signaler ce club
        </BaseButton>
        <p id="report-hint" class="club-page__hint">Bientôt disponible.</p>
      </section>

      <p class="club-page__notice">Avis bientôt disponible</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";

import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import { ApiError } from "@/services/api";
import { getPublicClub } from "@/services/public-clubs";
import type { PublicClub } from "@/types/public-club";

type State = "loading" | "ready" | "not-found" | "error";

const route = useRoute();
const club = ref<PublicClub | null>(null);
const state = ref<State>("loading");
let controller: AbortController | null = null;

const slug = computed(() => {
  const param = route.params.slug;
  return Array.isArray(param) ? (param[0] ?? "") : (param ?? "");
});

const initial = computed(() => club.value?.name.charAt(0).toUpperCase() ?? "");

const place = computed(() => {
  if (!club.value) {
    return "";
  }
  const location = [club.value.city, club.value.region].filter(Boolean).join(", ");
  return club.value.foundedOn
    ? `${location} · Fondé en ${club.value.foundedOn.slice(0, 4)}`
    : location;
});

const yearsLabel = computed(() => {
  const years = club.value?.stats.yearsOfExistence ?? null;
  if (years === null) {
    return "Non renseigné";
  }
  if (years < 1) {
    return "Moins d'un an";
  }
  return years === 1 ? "1 an" : `${String(years)} ans`;
});

async function load(target: string): Promise<void> {
  // Une navigation vers un autre club annule la lecture précédente.
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  state.value = "loading";
  club.value = null;

  try {
    const result = await getPublicClub(target, signal);
    club.value = result;
    state.value = "ready";
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    state.value = error instanceof ApiError && error.status === 404 ? "not-found" : "error";
  }
}

watch(slug, (value) => void load(value), { immediate: true });

onBeforeUnmount(() => {
  controller?.abort();
});
</script>

<style scoped>
.club-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.club-page__message {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}

.club-page__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.club-page__error {
  color: var(--color-refuse);
}

.club-page__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-6);
}

.club-page__logo {
  width: 96px;
  height: 96px;
  border-radius: var(--radius-card);
  object-fit: cover;
}

.club-page__logo--default {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-ink);
  color: var(--color-on-dark);
  font-family: var(--font-display);
  font-size: var(--text-h2);
}

.club-page__place {
  color: var(--color-ink-soft);
}

.club-page__verification {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.club-page__ffhb {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  color: var(--color-ink-soft);
}

.club-page__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--space-4);
  padding: var(--space-6);
  border-radius: var(--radius-card);
  background: var(--color-panel);
}

.club-page__stat dt {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.club-page__stat dd {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-h3);
}

.club-page__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.club-page__teams {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  padding: 0;
  list-style: none;
}

.club-page__teams li {
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
}

.club-page__actions {
  align-items: flex-start;
}

.club-page__hint {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.club-page__notice {
  padding: var(--space-4);
  border: 1px dashed var(--color-line);
  border-radius: var(--radius-card);
  color: var(--color-ink-soft);
  text-align: center;
}
</style>
