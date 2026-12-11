<template>
  <div class="container">
    <p class="account__kicker">Mon compte</p>
    <h1>Bienvenue</h1>
    <BaseCard v-if="auth.user" class="account__card">
      <dl class="account__details">
        <div>
          <dt>Adresse email</dt>
          <dd>{{ auth.user.email }}</dd>
        </div>
        <div>
          <dt>Type de compte</dt>
          <dd>
            <BaseBadge>{{ ROLE_LABELS[auth.user.role] }}</BaseBadge>
          </dd>
        </div>
      </dl>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import BaseBadge from "@/components/base/BaseBadge.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import { ROLE_LABELS } from "@/domain/roles";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
</script>

<style scoped>
.account__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--color-orange-dark);
}

.account__card {
  max-width: 480px;
}

.account__details {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
}

.account__details dt {
  font-size: var(--text-small);
  font-weight: 600;
  color: var(--color-ink-soft);
}

.account__details dd {
  margin: var(--space-1) 0 0;
}
</style>
