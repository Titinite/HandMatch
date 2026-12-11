<template>
  <div class="container auth">
    <BaseCard class="auth__card">
      <h1 class="auth__title">{{ title }}</h1>
      <slot />
      <p class="auth__alternative">
        <slot name="alternative" />
      </p>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import BaseCard from "@/components/base/BaseCard.vue";

defineProps<{ title: string }>();
</script>

<style scoped>
.auth {
  display: flex;
  justify-content: center;
}

.auth__card {
  width: 100%;
  max-width: 420px;
}

.auth__title {
  font-size: var(--text-h3);
}

.auth__alternative {
  margin: var(--space-6) 0 0;
  font-size: var(--text-small);
  color: var(--color-ink-soft);
}
</style>
