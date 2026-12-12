<template>
  <div class="container">
    <p class="registered__kicker">Inscription du club</p>
    <h1>Votre club est en cours de vérification</h1>
    <BaseCard class="registered__card">
      <p><BaseBadge tone="pending">En attente de vérification</BaseBadge></p>
      <p>Nous vérifions votre numéro d'affiliation FFHB. Réponse attendue sous 48 h.</p>
      <p>
        Votre compte est créé : vous pouvez vous reconnecter à tout moment avec votre adresse email.
      </p>
      <RouterLink :to="{ name: 'account' }">Voir mon compte</RouterLink>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";

import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseCard from "@/components/base/BaseCard.vue";
</script>

<style scoped>
.registered__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.registered__card {
  max-width: 560px;
}
</style>
