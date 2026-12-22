<template>
  <div class="container club-list">
    <header>
      <p class="club-list__kicker">Clubs</p>
      <h1>Les clubs de la bêta</h1>
    </header>

    <form class="club-list__search" role="search" @submit.prevent="submitSearch">
      <BaseInput v-model="nameInput" label="Nom du club" autocomplete="off" />
      <BaseInput v-model="cityInput" label="Ville" autocomplete="off" />
      <div class="club-list__search-actions">
        <BaseButton type="submit">Rechercher</BaseButton>
        <BaseButton v-if="hasFilters" variant="ghost" @click="resetSearch">Effacer</BaseButton>
      </div>
    </form>

    <p v-if="state === 'loading'" role="status">Chargement des clubs…</p>

    <div v-else-if="state === 'error'" class="club-list__message">
      <p class="club-list__error" role="alert">
        Impossible de charger les clubs. Réessayez dans un instant.
      </p>
      <BaseButton variant="outline" @click="load(params)">Réessayer</BaseButton>
    </div>

    <template v-else-if="result">
      <p v-if="result.pagination.total > 0" role="status" class="club-list__count">
        {{ countLabel }}
      </p>

      <div v-if="result.clubs.length === 0" class="club-list__message">
        <p>Aucun club trouvé.</p>
        <BaseButton v-if="result.pagination.total > 0" variant="outline" @click="goToPage(1)">
          Revenir à la première page
        </BaseButton>
        <p v-else-if="hasFilters">Modifiez ou effacez votre recherche pour voir plus de clubs.</p>
      </div>

      <ul v-else class="club-list__grid">
        <li v-for="club in result.clubs" :key="club.slug">
          <BaseCard class="club-card">
            <img
              v-if="club.logoUrl"
              class="club-card__logo"
              :src="club.logoUrl"
              alt=""
              loading="lazy"
            />
            <span v-else class="club-card__logo club-card__logo--default" aria-hidden="true">
              {{ club.name.charAt(0).toUpperCase() }}
            </span>
            <div class="club-card__body">
              <h2 class="club-card__name">
                <RouterLink
                  class="club-card__link"
                  :to="{ name: 'club-public', params: { slug: club.slug } }"
                >
                  {{ club.name }}
                </RouterLink>
              </h2>
              <p class="club-card__city">{{ club.city }}</p>
              <ul v-if="club.levels.length > 0" class="club-card__levels" aria-label="Niveaux">
                <li v-for="level in club.levels" :key="level">
                  <BaseBadge>{{ clubLevelLabel(level) }}</BaseBadge>
                </li>
              </ul>
              <BaseBadge tone="accepted">Vérifié FFHB</BaseBadge>
            </div>
          </BaseCard>
        </li>
      </ul>

      <nav v-if="result.pagination.totalPages > 1" class="club-list__pager" aria-label="Pagination">
        <BaseButton
          variant="outline"
          :disabled="params.page <= 1"
          @click="goToPage(params.page - 1)"
        >
          Précédent
        </BaseButton>
        <span>Page {{ result.pagination.page }} sur {{ result.pagination.totalPages }}</span>
        <BaseButton
          variant="outline"
          :disabled="params.page >= result.pagination.totalPages"
          @click="goToPage(params.page + 1)"
        >
          Suivant
        </BaseButton>
      </nav>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { LocationQueryValue } from "vue-router";
import { RouterLink, useRoute, useRouter } from "vue-router";

import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import BaseInput from "@/components/base/BaseInput.vue";
import { clubLevelLabel } from "@/domain/club";
import { listPublicClubs } from "@/services/public-clubs";
import type { ClubListParams, PublicClubList } from "@/types/club-list";

type State = "loading" | "ready" | "error";

/** Page maximale acceptée par l'API. */
const MAX_PAGE = 1000;

const route = useRoute();
const router = useRouter();
const result = ref<PublicClubList | null>(null);
const state = ref<State>("loading");
const nameInput = ref("");
const cityInput = ref("");
let controller: AbortController | null = null;

function firstValue(value: LocationQueryValue | LocationQueryValue[] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first ?? "";
}

// L'URL est la source de vérité : la recherche se partage et survit au rechargement.
const params = computed<ClubListParams>(() => {
  const page = Number.parseInt(firstValue(route.query.page), 10);
  return {
    page: Number.isInteger(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
    name: firstValue(route.query.name),
    city: firstValue(route.query.city),
  };
});

const hasFilters = computed(() => params.value.name !== "" || params.value.city !== "");

const countLabel = computed(() => {
  const total = result.value?.pagination.total ?? 0;
  return total === 1 ? "1 club" : `${String(total)} clubs`;
});

async function load(target: ClubListParams): Promise<void> {
  // Une nouvelle recherche annule la précédente.
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  state.value = "loading";

  try {
    result.value = await listPublicClubs(target, signal);
    state.value = "ready";
  } catch {
    if (signal.aborted) {
      return;
    }
    state.value = "error";
  }
}

async function submitSearch(): Promise<void> {
  await router.push({
    name: "club-list",
    query: { name: nameInput.value.trim() || undefined, city: cityInput.value.trim() || undefined },
  });
}

async function resetSearch(): Promise<void> {
  await router.push({ name: "club-list", query: {} });
}

async function goToPage(page: number): Promise<void> {
  await router.push({
    name: "club-list",
    query: { ...route.query, page: page > 1 ? String(page) : undefined },
  });
}

watch(
  params,
  (value) => {
    nameInput.value = value.name;
    cityInput.value = value.city;
    void load(value);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  controller?.abort();
});
</script>

<style scoped>
.club-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.club-list__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.club-list__search {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4);
  align-items: end;
}

.club-list__search-actions {
  display: flex;
  gap: var(--space-3);
}

.club-list__message {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}

.club-list__error {
  color: var(--color-refuse);
}

.club-list__count {
  color: var(--color-ink-soft);
}

.club-list__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--space-4);
  padding: 0;
  list-style: none;
}

.club-card {
  position: relative;
  display: flex;
  gap: var(--space-4);
  height: 100%;
}

.club-card:hover,
.club-card:focus-within {
  border-color: var(--color-ink);
}

.club-card__logo {
  flex: none;
  width: 56px;
  height: 56px;
  border-radius: var(--radius-card);
  object-fit: cover;
}

.club-card__logo--default {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-ink);
  color: var(--color-on-dark);
  font-family: var(--font-display);
  font-size: var(--text-h3);
}

.club-card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}

.club-card__name {
  font-size: var(--text-h3);
}

/* Étend la zone cliquable à toute la carte, avec un seul lien pour le clavier. */
.club-card__link::after {
  content: "";
  position: absolute;
  inset: 0;
}

.club-card__city {
  color: var(--color-ink-soft);
}

.club-card__levels {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: 0;
  list-style: none;
}

.club-list__pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
}
</style>
