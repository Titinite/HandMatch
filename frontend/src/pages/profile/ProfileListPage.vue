<template>
  <div class="container profile-list">
    <header>
      <p class="profile-list__kicker">Profils</p>
      <h1>Les profils inscrits</h1>
    </header>

    <div class="profile-list__filters" role="group" aria-label="Filtres">
      <BaseSelect v-model="roleModel" label="Type de profil" :options="ROLE_FILTER_OPTIONS" />
      <BaseSwitch v-model="availableModel" label="Disponibles uniquement" />
    </div>

    <p v-if="state === 'loading'" role="status">Chargement des profils…</p>

    <section v-else-if="state === 'club-not-verified'" class="profile-list__message">
      <h2>Club non vérifié</h2>
      <p>Seuls les clubs vérifiés peuvent consulter les profils.</p>
      <RouterLink :to="{ name: 'club-status' }">Voir le statut de mon club</RouterLink>
    </section>

    <section v-else-if="state === 'forbidden'" class="profile-list__message">
      <h2>Accès refusé</h2>
      <p>Votre compte ne donne pas accès à la liste des profils.</p>
      <RouterLink :to="{ name: 'home' }">Retour à l'accueil</RouterLink>
    </section>

    <div v-else-if="state === 'error'" class="profile-list__message">
      <p class="profile-list__error" role="alert">
        Impossible de charger les profils. Réessayez dans un instant.
      </p>
      <BaseButton variant="outline" @click="load(params)">Réessayer</BaseButton>
    </div>

    <template v-else-if="result">
      <p v-if="result.pagination.total > 0" role="status" class="profile-list__count">
        {{ countLabel }}
      </p>

      <div v-if="result.profiles.length === 0" class="profile-list__message">
        <p>Aucun profil trouvé.</p>
        <BaseButton v-if="result.pagination.total > 0" variant="outline" @click="goToPage(1)">
          Revenir à la première page
        </BaseButton>
        <p v-else-if="hasFilters">Modifiez les filtres pour voir plus de profils.</p>
      </div>

      <ul v-else class="profile-list__grid">
        <li v-for="profile in result.profiles" :key="profile.slug">
          <BaseCard class="profile-card">
            <img
              v-if="profile.photoUrl"
              class="profile-card__avatar"
              :src="profile.photoUrl"
              alt=""
              loading="lazy"
            />
            <span
              v-else
              class="profile-card__avatar profile-card__avatar--default"
              aria-hidden="true"
            >
              {{ profile.firstName.charAt(0).toUpperCase() }}
            </span>
            <div class="profile-card__body">
              <h2 class="profile-card__name">
                <RouterLink
                  class="profile-card__link"
                  :to="{ name: 'profile-public', params: { slug: profile.slug } }"
                >
                  {{ profile.firstName }}
                </RouterLink>
              </h2>
              <p class="profile-card__meta">
                {{ ROLE_LABELS[profile.role] }} · {{ profile.age }} ans
              </p>
              <p v-if="profile.positions.length > 0">
                {{ profile.positions.map(positionLabel).join(", ") }}
              </p>
              <p class="profile-card__place">{{ formatPlace(profile.city, profile.distanceKm) }}</p>
              <ul
                v-if="profile.soughtLevels.length > 0"
                class="profile-card__levels"
                aria-label="Niveaux recherchés"
              >
                <li v-for="level in profile.soughtLevels" :key="level">
                  <BaseBadge>{{ clubLevelLabel(level) }}</BaseBadge>
                </li>
              </ul>
              <BaseBadge v-if="profile.isAvailable" tone="accepted">Disponible</BaseBadge>
            </div>
          </BaseCard>
        </li>
      </ul>

      <nav
        v-if="result.pagination.totalPages > 1"
        class="profile-list__pager"
        aria-label="Pagination"
      >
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
import BaseSelect from "@/components/base/BaseSelect.vue";
import BaseSwitch from "@/components/base/BaseSwitch.vue";
import { clubLevelLabel } from "@/domain/club";
import { formatPlace, positionLabel } from "@/domain/profile";
import type { ProfileRole } from "@/domain/roles";
import { PROFILE_ROLES, ROLE_LABELS } from "@/domain/roles";
import { ApiError } from "@/services/api";
import { listPublicProfiles } from "@/services/public-profiles";
import type { ProfileListParams, PublicProfileList } from "@/types/profile-list";

type State = "loading" | "ready" | "error" | "club-not-verified" | "forbidden";

/** Page maximale acceptée par l'API. */
const MAX_PAGE = 1000;

const ROLE_FILTER_OPTIONS = [
  { value: "", label: "Tous les types" },
  { value: "joueur", label: "Joueurs" },
  { value: "entraineur", label: "Entraîneurs" },
  { value: "benevole", label: "Bénévoles" },
];

const route = useRoute();
const router = useRouter();
const result = ref<PublicProfileList | null>(null);
const state = ref<State>("loading");
let controller: AbortController | null = null;

function firstValue(value: LocationQueryValue | LocationQueryValue[] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first ?? "";
}

function toProfileRole(value: string): ProfileRole | "" {
  return PROFILE_ROLES.find((role) => role === value) ?? "";
}

// L'URL est la source de vérité : la recherche se partage et survit au rechargement.
const params = computed<ProfileListParams>(() => {
  const page = Number.parseInt(firstValue(route.query.page), 10);
  return {
    page: Number.isInteger(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
    role: toProfileRole(firstValue(route.query.role)),
    availableOnly: firstValue(route.query.available) === "true",
  };
});

const hasFilters = computed(() => params.value.role !== "" || params.value.availableOnly);

const countLabel = computed(() => {
  const total = result.value?.pagination.total ?? 0;
  return total === 1 ? "1 profil" : `${String(total)} profils`;
});

/** Changer un filtre revient à la première page. */
async function applyFilters(next: { role?: ProfileRole | ""; availableOnly?: boolean }) {
  const role = next.role ?? params.value.role;
  const availableOnly = next.availableOnly ?? params.value.availableOnly;
  await router.push({
    name: "profile-list",
    query: { role: role || undefined, available: availableOnly ? "true" : undefined },
  });
}

const roleModel = computed<string>({
  get: () => params.value.role,
  set: (value) => void applyFilters({ role: toProfileRole(value) }),
});

const availableModel = computed<boolean>({
  get: () => params.value.availableOnly,
  set: (value) => void applyFilters({ availableOnly: value }),
});

function stateForError(error: unknown): State {
  if (error instanceof ApiError && error.status === 403) {
    return error.code === "CLUB_NOT_VERIFIED" ? "club-not-verified" : "forbidden";
  }
  return "error";
}

async function load(target: ProfileListParams): Promise<void> {
  // Une nouvelle recherche annule la précédente.
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  state.value = "loading";

  try {
    result.value = await listPublicProfiles(target, signal);
    state.value = "ready";
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    state.value = stateForError(error);
  }
}

async function goToPage(page: number): Promise<void> {
  await router.push({
    name: "profile-list",
    query: { ...route.query, page: page > 1 ? String(page) : undefined },
  });
}

watch(params, (value) => void load(value), { immediate: true });

onBeforeUnmount(() => {
  controller?.abort();
});
</script>

<style scoped>
.profile-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.profile-list__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.profile-list__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--space-6);
}

.profile-list__message {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}

.profile-list__error {
  color: var(--color-refuse);
}

.profile-list__count {
  color: var(--color-ink-soft);
}

.profile-list__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--space-4);
  padding: 0;
  list-style: none;
}

.profile-card {
  position: relative;
  display: flex;
  gap: var(--space-4);
  height: 100%;
}

.profile-card:hover,
.profile-card:focus-within {
  border-color: var(--color-ink);
}

.profile-card__avatar {
  flex: none;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  object-fit: cover;
}

.profile-card__avatar--default {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-ink);
  color: var(--color-on-dark);
  font-family: var(--font-display);
  font-size: var(--text-h3);
}

.profile-card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}

.profile-card__name {
  font-size: var(--text-h3);
}

/* Étend la zone cliquable à toute la carte, avec un seul lien pour le clavier. */
.profile-card__link::after {
  content: "";
  position: absolute;
  inset: 0;
}

.profile-card__meta,
.profile-card__place {
  color: var(--color-ink-soft);
}

.profile-card__levels {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: 0;
  list-style: none;
}

.profile-list__pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
}
</style>
