<template>
  <div class="container">
    <p class="forbidden__code">Erreur 403</p>
    <h1>Accès refusé</h1>
    <p>Ton type de compte ne donne pas accès à cette page.</p>
    <RouterLink to="/">Retour à l'accueil</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";
</script>

<style scoped>
.forbidden__code {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}
</style>
