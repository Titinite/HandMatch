<template>
  <div class="container profile-page">
    <p v-if="state === 'loading'" role="status">Chargement du profil…</p>

    <section v-else-if="state === 'not-found'" class="profile-page__message">
      <p class="profile-page__kicker">Erreur 404</p>
      <h1>Profil introuvable</h1>
      <p>Ce profil n'existe pas ou n'est pas consultable.</p>
      <RouterLink :to="{ name: 'home' }">Retour à l'accueil</RouterLink>
    </section>

    <section v-else-if="state === 'club-not-verified'" class="profile-page__message">
      <p class="profile-page__kicker">Erreur 403</p>
      <h1>Club non vérifié</h1>
      <p>Seuls les clubs vérifiés peuvent consulter la fiche d'un profil.</p>
      <RouterLink :to="{ name: 'club-status' }">Voir le statut de mon club</RouterLink>
    </section>

    <section v-else-if="state === 'forbidden'" class="profile-page__message">
      <p class="profile-page__kicker">Erreur 403</p>
      <h1>Accès refusé</h1>
      <p>Votre compte ne donne pas accès à cette fiche.</p>
      <RouterLink :to="{ name: 'home' }">Retour à l'accueil</RouterLink>
    </section>

    <section v-else-if="state === 'error'" class="profile-page__message">
      <p class="profile-page__error" role="alert">
        Impossible de charger le profil. Réessayez dans un instant.
      </p>
      <BaseButton variant="outline" @click="load(slug)">Réessayer</BaseButton>
    </section>

    <template v-else-if="profile">
      <header class="profile-page__header">
        <img
          v-if="profile.photoUrl"
          class="profile-page__avatar"
          :src="profile.photoUrl"
          :alt="`Photo de ${profile.firstName}`"
        />
        <span v-else class="profile-page__avatar profile-page__avatar--default" aria-hidden="true">
          {{ initial }}
        </span>
        <div>
          <h1>{{ profile.firstName }}</h1>
          <p class="profile-page__role">{{ ROLE_LABELS[profile.role] }}</p>
          <p>
            <BaseBadge :tone="profile.isAvailable ? 'accepted' : 'neutral'">
              {{ profile.isAvailable ? "En recherche active" : "Pas en recherche actuellement" }}
            </BaseBadge>
          </p>
        </div>
      </header>

      <dl class="profile-page__facts" aria-label="Informations clés">
        <div class="profile-page__fact">
          <dt>Âge</dt>
          <dd>{{ profile.age }} ans (né le {{ birthDate }})</dd>
        </div>
        <div class="profile-page__fact">
          <dt>Genre</dt>
          <dd>{{ genderLabel(profile.gender) }}</dd>
        </div>
        <div v-if="profile.positions.length > 0" class="profile-page__fact">
          <dt>{{ profile.positions.length > 1 ? "Postes" : "Poste" }}</dt>
          <dd>{{ profile.positions.map(positionLabel).join(", ") }}</dd>
        </div>
        <div v-if="profile.functions.length > 0" class="profile-page__fact">
          <dt>{{ profile.functions.length > 1 ? "Fonctions" : "Fonction" }}</dt>
          <dd>{{ formatFunctions(profile.functions, profile.otherFunctionLabel).join(", ") }}</dd>
        </div>
        <div v-if="profile.ageCategories.length > 0" class="profile-page__fact">
          <dt>Catégories encadrées</dt>
          <dd>{{ labelsOf(AGE_CATEGORY_OPTIONS, profile.ageCategories).join(", ") }}</dd>
        </div>
        <div v-if="profile.availabilitySlots.length > 0" class="profile-page__fact">
          <dt>Disponibilités</dt>
          <dd>{{ labelsOf(AVAILABILITY_SLOT_OPTIONS, profile.availabilitySlots).join(", ") }}</dd>
        </div>
        <div class="profile-page__fact">
          <dt>Localisation</dt>
          <dd>{{ formatPlace(profile.city, profile.distanceKm) }}</dd>
        </div>
        <div class="profile-page__fact">
          <dt>Mobilité</dt>
          <dd>{{ formatMobility(profile.mobilityKm) }}</dd>
        </div>
        <div v-if="profile.soughtLevels.length > 0" class="profile-page__fact">
          <dt>Niveau recherché</dt>
          <dd>{{ profile.soughtLevels.map(clubLevelLabel).join(", ") }}</dd>
        </div>
        <div v-if="profile.phoneMasked" class="profile-page__fact">
          <dt>Téléphone</dt>
          <dd class="profile-page__phone">
            <span aria-hidden="true">{{ profile.phoneMasked }}</span>
            <span class="visually-hidden">
              Numéro masqué, se terminant par {{ profile.phoneMasked.slice(-2) }}
            </span>
          </dd>
        </div>
      </dl>

      <section class="profile-page__section" aria-labelledby="career-title">
        <h2 id="career-title">Parcours</h2>
        <p v-if="profile.career.length === 0">Parcours non renseigné.</p>
        <ul v-else class="profile-page__career">
          <li v-for="entry in profile.career" :key="`${entry.clubName}-${String(entry.startYear)}`">
            <strong>{{ entry.clubName }}</strong>
            <span>{{ formatCareerPeriod(entry) }}</span>
          </li>
        </ul>
      </section>

      <section
        v-if="profile.role !== 'joueur'"
        class="profile-page__section"
        aria-labelledby="qualifications-title"
      >
        <h2 id="qualifications-title">Qualifications</h2>
        <p v-if="profile.qualifications.length === 0">Qualifications non renseignées.</p>
        <ul v-else class="profile-page__career">
          <li v-for="(qualification, index) in profile.qualifications" :key="index">
            <strong>{{ qualification.title }}</strong>
            <span v-if="qualification.year !== null">{{ qualification.year }}</span>
          </li>
        </ul>
      </section>

      <section class="profile-page__section" aria-labelledby="about-title">
        <h2 id="about-title">À propos</h2>
        <p v-if="profile.about" class="profile-page__about">{{ profile.about }}</p>
        <p v-else>Pas encore de présentation.</p>
      </section>

      <section class="profile-page__section profile-page__actions">
        <BaseButton disabled aria-describedby="actions-hint">Contacter</BaseButton>
        <BaseButton variant="ghost" disabled aria-describedby="actions-hint">
          Signaler ce profil ou un comportement suspect
        </BaseButton>
        <p id="actions-hint" class="profile-page__hint">Bientôt disponible.</p>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";

import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import { clubLevelLabel } from "@/domain/club";
import { formatCareerPeriod } from "@/domain/career";
import {
  formatBirthDate,
  formatMobility,
  formatPlace,
  genderLabel,
  positionLabel,
} from "@/domain/profile";
import {
  AGE_CATEGORY_OPTIONS,
  AVAILABILITY_SLOT_OPTIONS,
  formatFunctions,
  labelsOf,
} from "@/domain/profile-staff";
import { ROLE_LABELS } from "@/domain/roles";
import { ApiError } from "@/services/api";
import { getPublicProfile } from "@/services/public-profiles";
import type { PublicProfile } from "@/types/public-profile";

type State = "loading" | "ready" | "not-found" | "club-not-verified" | "forbidden" | "error";

const route = useRoute();
const profile = ref<PublicProfile | null>(null);
const state = ref<State>("loading");
let controller: AbortController | null = null;

const slug = computed(() => {
  const param = route.params.slug;
  return Array.isArray(param) ? (param[0] ?? "") : (param ?? "");
});

const initial = computed(() => profile.value?.firstName.charAt(0).toUpperCase() ?? "");
const birthDate = computed(() => (profile.value ? formatBirthDate(profile.value.dateOfBirth) : ""));

function stateForError(error: unknown): State {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return "not-found";
    }
    if (error.status === 403) {
      return error.code === "CLUB_NOT_VERIFIED" ? "club-not-verified" : "forbidden";
    }
  }
  return "error";
}

async function load(target: string): Promise<void> {
  // Une navigation vers un autre profil annule la lecture précédente.
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  state.value = "loading";
  profile.value = null;

  try {
    const result = await getPublicProfile(target, signal);
    profile.value = result;
    state.value = "ready";
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    state.value = stateForError(error);
  }
}

watch(slug, (value) => void load(value), { immediate: true });

onBeforeUnmount(() => {
  controller?.abort();
});
</script>

<style scoped>
.profile-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.profile-page__message {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}

.profile-page__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.profile-page__error {
  color: var(--color-refuse);
}

.profile-page__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-6);
}

.profile-page__avatar {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
}

.profile-page__avatar--default {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-ink);
  color: var(--color-on-dark);
  font-family: var(--font-display);
  font-size: var(--text-h2);
}

.profile-page__role {
  margin-bottom: var(--space-3);
  color: var(--color-ink-soft);
}

.profile-page__facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4);
  padding: var(--space-6);
  border-radius: var(--radius-card);
  background: var(--color-panel);
}

.profile-page__fact dt {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}

.profile-page__fact dd {
  margin: 0;
}

.profile-page__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.profile-page__career {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: 0;
  list-style: none;
}

.profile-page__career li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.profile-page__about {
  white-space: pre-line;
}

.profile-page__actions {
  align-items: flex-start;
}

.profile-page__hint {
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}
</style>
