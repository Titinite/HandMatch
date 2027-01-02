<template>
  <header class="header">
    <div class="container header__inner">
      <RouterLink to="/" class="header__brand" aria-label="HandMatch, retour à l'accueil">
        <BrandLogo />
      </RouterLink>

      <button
        class="header__toggle"
        type="button"
        aria-controls="main-nav"
        :aria-expanded="isMobileNavOpen"
        @click="ui.toggleMobileNav()"
      >
        <span class="visually-hidden">Menu</span>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" fill="none" />
        </svg>
      </button>

      <nav
        id="main-nav"
        class="header__nav"
        :class="{ 'is-open': isMobileNavOpen }"
        aria-label="Navigation principale"
      >
        <ul class="header__list">
          <li v-for="link in links" :key="link.to">
            <RouterLink :to="link.to" class="header__link">{{ link.label }}</RouterLink>
          </li>
          <template v-if="isLoaded">
            <template v-if="user">
              <li v-if="canBrowseProfiles">
                <RouterLink to="/profils" class="header__link">Profils</RouterLink>
              </li>
              <li v-if="user.role === 'admin'">
                <RouterLink to="/admin/clubs" class="header__link">Administration</RouterLink>
              </li>
              <li>
                <RouterLink to="/compte" class="header__link">Mon compte</RouterLink>
              </li>
              <li v-if="hasProfile">
                <RouterLink to="/profil/modifier" class="header__link">Mon profil</RouterLink>
              </li>
              <li>
                <button type="button" class="header__link header__button" @click="logout">
                  Se déconnecter
                </button>
              </li>
            </template>
            <template v-else>
              <li>
                <RouterLink to="/connexion" class="header__link">Se connecter</RouterLink>
              </li>
              <li>
                <RouterLink to="/inscription" class="header__cta">Créer un compte</RouterLink>
              </li>
            </template>
          </template>
        </ul>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import BrandLogo from "@/components/layout/BrandLogo.vue";
import { PROFILE_ROLES } from "@/domain/roles";
import { useAuthStore } from "@/stores/auth";
import { useUiStore } from "@/stores/ui";

const route = useRoute();
const router = useRouter();
const ui = useUiStore();
const auth = useAuthStore();
const { isMobileNavOpen } = storeToRefs(ui);
const { user, isLoaded } = storeToRefs(auth);
const hasProfile = computed(
  () => user.value !== null && (PROFILE_ROLES as readonly string[]).includes(user.value.role),
);

const canBrowseProfiles = computed(
  () => user.value !== null && (user.value.role === "club" || user.value.role === "admin"),
);

const links = [
  { to: "/", label: "Accueil" },
  { to: "/clubs", label: "Clubs" },
  ...(import.meta.env.DEV ? [{ to: "/design-system", label: "Design system" }] : []),
];

async function logout(): Promise<void> {
  try {
    await auth.logout();
    await router.push({ name: "home" });
  } catch {
    // API injoignable : l'utilisateur reste connecté et peut réessayer.
  }
}

watch(
  () => route.fullPath,
  () => {
    ui.closeMobileNav();
  },
);
</script>

<style scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--color-paper);
  border-bottom: 1px solid var(--color-line);
}

.header__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  padding-block: var(--space-3);
}

.header__brand {
  text-decoration: none;
}

.header__toggle {
  display: inline-flex;
  padding: var(--space-2);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--color-ink);
  cursor: pointer;
}

.header__nav {
  display: none;
  width: 100%;
  padding-top: var(--space-3);
}

.header__nav.is-open {
  display: block;
}

.header__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.header__link {
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 700;
  letter-spacing: 0.3px;
  text-decoration: none;
  text-transform: uppercase;
  color: var(--color-ink-soft);
}

.header__button {
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.header__link:hover,
.header__link.router-link-exact-active {
  color: var(--color-orange-dark);
}

.header__cta {
  display: inline-block;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-button);
  background: var(--color-orange);
  color: var(--color-on-orange);
  font-family: var(--font-mono);
  font-size: var(--text-mono);
  font-weight: 700;
  letter-spacing: 0.3px;
  text-decoration: none;
  text-transform: uppercase;
}

.header__cta:hover {
  background: var(--color-orange-dark);
  color: var(--color-on-dark);
}

@media (min-width: 861px) {
  .header__toggle {
    display: none;
  }

  .header__nav {
    display: block;
    width: auto;
    padding-top: 0;
  }

  .header__list {
    flex-direction: row;
    align-items: center;
    gap: var(--space-6);
  }
}
</style>
