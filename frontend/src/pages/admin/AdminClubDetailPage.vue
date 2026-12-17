<template>
  <div class="container detail">
    <RouterLink :to="{ name: 'admin-clubs' }">← Retour à la liste</RouterLink>

    <p v-if="isLoading" role="status">Chargement…</p>
    <p v-else-if="loadError" class="detail__error" role="alert">{{ loadError }}</p>
    <template v-else-if="club">
      <h1>{{ club.name }}</h1>
      <p>
        <BaseBadge :tone="STATUS_BADGES[club.verificationStatus].tone">
          {{ STATUS_BADGES[club.verificationStatus].label }}
        </BaseBadge>
      </p>

      <BaseCard class="detail__card">
        <dl class="detail__fields">
          <div>
            <dt>Ville</dt>
            <dd>{{ club.city }}</dd>
          </div>
          <div>
            <dt>Numéro FFHB</dt>
            <dd>
              {{ club.ffhbNumber }}
              <a :href="FFHB_DIRECTORY_URL" target="_blank" rel="noopener noreferrer">
                Rechercher dans l'annuaire de la FFHB (nouvel onglet)
              </a>
            </dd>
          </div>
          <div>
            <dt>Email de contact</dt>
            <dd>
              <a :href="`mailto:${club.contactEmail}`">{{ club.contactEmail }}</a>
            </dd>
          </div>
          <div>
            <dt>Date de fondation</dt>
            <dd>{{ club.foundedOn ? formatDate(club.foundedOn) : "Non renseignée" }}</dd>
          </div>
          <div>
            <dt>Inscrit le</dt>
            <dd>{{ formatDateTime(club.createdAt) }}</dd>
          </div>
          <div>
            <dt>Dernière demande de vérification</dt>
            <dd>{{ formatDateTime(club.requestedAt) }}</dd>
          </div>
          <div>
            <dt>Équipes</dt>
            <dd>
              <ul class="detail__teams">
                <li v-for="team in club.teams" :key="team.id">{{ team.name }}</li>
              </ul>
            </dd>
          </div>
          <div v-if="club.verificationNote">
            <dt>Dernier motif de refus</dt>
            <dd>{{ club.verificationNote }}</dd>
          </div>
        </dl>
      </BaseCard>

      <section
        v-if="decisions.length > 0"
        class="detail__decision"
        aria-labelledby="decision-title"
      >
        <h2 id="decision-title" class="detail__subtitle">Décision</h2>

        <div v-if="decisions.includes('refuse')" class="detail__note">
          <label for="decision-note">Motif (obligatoire pour un refus, visible du club)</label>
          <textarea
            id="decision-note"
            v-model="note"
            rows="3"
            maxlength="1000"
            :aria-invalid="fieldErrors.note ? 'true' : undefined"
            :aria-describedby="fieldErrors.note ? 'decision-note-error' : undefined"
          />
          <p v-if="fieldErrors.note" id="decision-note-error" class="detail__error" role="alert">
            {{ fieldErrors.note }}
          </p>
        </div>

        <p v-if="formError" class="detail__error" role="alert">{{ formError }}</p>

        <div class="detail__actions">
          <BaseButton
            v-if="decisions.includes('verifie')"
            :disabled="isSubmitting"
            @click="decide('verifie')"
          >
            Valider le club
          </BaseButton>
          <BaseButton
            v-if="decisions.includes('refuse')"
            variant="outline"
            :disabled="isSubmitting"
            @click="decide('refuse')"
          >
            Refuser le club
          </BaseButton>
        </div>
      </section>

      <p v-if="success" class="detail__success" role="status">{{ success }}</p>

      <VerificationHistory :events="club.events" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";

import VerificationHistory from "@/components/admin/VerificationHistory.vue";
import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import {
  availableDecisions,
  FFHB_DIRECTORY_URL,
  formatDate,
  formatDateTime,
  STATUS_BADGES,
} from "@/domain/club-verification";
import { useFormErrors } from "@/composables/useFormErrors";
import { fetchClub, sendDecision } from "@/services/admin-clubs";
import { ApiError } from "@/services/api";
import type { AdminClubDetail, VerificationDecision } from "@/types/admin";

const clubId = String(useRoute().params.id);
const { fieldErrors, formError, reset, setFieldError, handleApiError } = useFormErrors();

const club = ref<AdminClubDetail | null>(null);
const note = ref("");
const success = ref("");
const isLoading = ref(true);
const isSubmitting = ref(false);
const loadError = ref("");

const decisions = computed(() =>
  club.value ? availableDecisions(club.value.verificationStatus) : [],
);

async function load(): Promise<void> {
  try {
    club.value = await fetchClub(clubId);
    loadError.value = "";
  } catch (error) {
    loadError.value =
      error instanceof ApiError && error.status === 404
        ? "Ce club est introuvable."
        : "Impossible de charger la fiche. Réessayez dans un instant.";
  } finally {
    isLoading.value = false;
  }
}

async function decide(decision: VerificationDecision): Promise<void> {
  reset();
  success.value = "";
  const trimmedNote = note.value.trim();
  if (decision === "refuse" && trimmedNote === "") {
    setFieldError("note", "Le motif du refus est obligatoire.");
    return;
  }

  isSubmitting.value = true;
  try {
    club.value = await sendDecision(clubId, decision, trimmedNote);
    note.value = "";
    success.value = decision === "verifie" ? "Le club est validé." : "Le refus est enregistré.";
  } catch (error) {
    handleApiError(error);
    // Le statut a changé ailleurs (autre session) : on recharge la fiche à jour.
    if (
      error instanceof ApiError &&
      (error.code === "CLUB_STATUS_CHANGED" || error.code === "DECISION_NOT_ALLOWED")
    ) {
      await load();
    }
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  align-items: flex-start;
}

.detail > * {
  max-width: 720px;
}

.detail__card {
  width: 100%;
}

.detail__fields {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
}

.detail__fields dt {
  font-size: var(--text-small);
  font-weight: 600;
  color: var(--color-ink-soft);
}

.detail__fields dd {
  margin: var(--space-1) 0 0;
}

.detail__teams {
  margin: 0;
  padding-left: var(--space-4);
}

.detail__subtitle {
  font-size: var(--text-h3);
}

.detail__decision {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
}

.detail__note {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.detail__note label {
  font-size: var(--text-small);
  font-weight: 600;
}

.detail__note textarea {
  padding: var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-input);
  font: inherit;
  color: var(--color-ink);
  background: var(--color-surface);
}

.detail__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.detail__error {
  margin: 0;
  color: var(--color-refuse);
}

.detail__success {
  margin: 0;
  color: var(--color-ok);
  font-weight: 600;
}
</style>
