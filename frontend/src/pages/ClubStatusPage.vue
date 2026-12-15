<template>
  <div class="container">
    <p class="status__kicker">Espace club</p>
    <h1>{{ club.club?.name ?? "Statut du club" }}</h1>

    <p v-if="isLoading" role="status">Chargement…</p>
    <p v-else-if="loadError" class="status__error" role="alert">{{ loadError }}</p>
    <div v-else-if="club.club" class="status__content">
      <ClubStatusBanner :status="club.club.verificationStatus" :note="club.club.verificationNote" />
      <RouterLink :to="{ name: 'club-profile' }">Modifier le profil du club</RouterLink>
      <RouterLink :to="{ name: 'account' }">Voir mon compte</RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import ClubStatusBanner from "@/components/club/ClubStatusBanner.vue";
import { useClubStore } from "@/stores/club";

const club = useClubStore();
const isLoading = ref(true);
const loadError = ref("");

// Relit toujours le statut : il a pu changer côté serveur depuis la dernière visite.
onMounted(async () => {
  try {
    await club.refresh();
  } catch {
    loadError.value = "Impossible de charger le statut de votre club. Réessayez dans un instant.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<style scoped>
.status__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.status__content {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  max-width: 640px;
}

.status__error {
  color: var(--color-refuse);
}
</style>
