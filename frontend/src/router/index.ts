import type { RouteRecordRaw } from "vue-router";
import { createRouter, createWebHistory } from "vue-router";

import type { Role } from "@/domain/roles";
import { PROFILE_ROLES } from "@/domain/roles";
import { useAuthStore } from "@/stores/auth";
import { useClubStore } from "@/stores/club";
import type { VerificationStatus } from "@/types/club";

import { resolveGuard } from "./guards";

const APP_NAME = "HandMatch";

// Page de référence des composants : disponible en développement uniquement.
const devRoutes: RouteRecordRaw[] = import.meta.env.DEV
  ? [
      {
        path: "/design-system",
        name: "design-system",
        component: () => import("@/pages/dev/DesignSystemPage.vue"),
        meta: { title: "Design system" },
      },
    ]
  : [];

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "home",
      component: () => import("@/pages/home/HomePage.vue"),
      meta: { title: "Accueil" },
    },
    {
      path: "/connexion",
      name: "login",
      component: () => import("@/pages/auth/LoginPage.vue"),
      meta: { title: "Connexion", guestOnly: true },
    },
    {
      path: "/inscription",
      name: "register",
      component: () => import("@/pages/auth/RegisterPage.vue"),
      meta: { title: "Inscription d'un parent ou tuteur", guestOnly: true },
    },
    {
      path: "/inscription-joueur",
      name: "profile-register",
      component: () => import("@/pages/profile/ProfileRegisterPage.vue"),
      meta: { title: "Créer mon profil", guestOnly: true },
    },
    {
      path: "/inscription-joueur/conditions",
      name: "profile-terms",
      component: () => import("@/pages/profile/ProfileTermsPage.vue"),
      meta: { title: "Conditions d'utilisation", guestOnly: true },
    },
    {
      path: "/inscription-club",
      name: "club-register",
      component: () => import("@/pages/club/ClubRegisterPage.vue"),
      meta: { title: "Inscription d'un club", guestOnly: true },
    },
    {
      path: "/club/statut",
      name: "club-status",
      component: () => import("@/pages/club/ClubStatusPage.vue"),
      meta: { title: "Statut du club", roles: ["club"] },
    },
    {
      path: "/admin/clubs",
      name: "admin-clubs",
      component: () => import("@/pages/admin/AdminClubsPage.vue"),
      meta: { title: "Vérification des clubs", roles: ["admin"] },
    },
    {
      path: "/admin/clubs/:id",
      name: "admin-club-detail",
      component: () => import("@/pages/admin/AdminClubDetailPage.vue"),
      meta: { title: "Fiche de vérification", roles: ["admin"] },
    },
    {
      path: "/club/profil",
      name: "club-profile",
      component: () => import("@/pages/club/ClubProfilePage.vue"),
      meta: { title: "Profil du club", roles: ["club"] },
    },
    {
      path: "/clubs",
      name: "club-list",
      component: () => import("@/pages/club/ClubListPage.vue"),
      meta: { title: "Clubs" },
    },
    {
      // Au pluriel : `/club/statut` et `/club/profil` sont des pages du compte club.
      path: "/clubs/:slug",
      name: "club-public",
      component: () => import("@/pages/club/PublicClubPage.vue"),
      meta: { title: "Fiche du club" },
    },
    {
      // Réservée aux clubs et aux administrateurs ; le statut « vérifié » du club est contrôlé par l'API.
      path: "/profils",
      name: "profile-list",
      component: () => import("@/pages/profile/ProfileListPage.vue"),
      meta: { title: "Profils", roles: ["club", "admin"] },
    },
    {
      // Au pluriel : `/profil/modifier` est la page de modification de son propre profil.
      path: "/profils/:slug",
      name: "profile-public",
      component: () => import("@/pages/profile/PublicProfilePage.vue"),
      meta: { title: "Fiche d'un profil", requiresAuth: true },
    },
    {
      path: "/compte",
      name: "account",
      component: () => import("@/pages/account/AccountPage.vue"),
      meta: { title: "Mon compte", requiresAuth: true },
    },
    {
      path: "/profil/modifier",
      name: "profile-edit",
      component: () => import("@/pages/profile/ProfileEditPage.vue"),
      meta: { title: "Modifier mon profil", roles: [...PROFILE_ROLES] },
    },
    {
      path: "/acces-refuse",
      name: "forbidden",
      component: () => import("@/pages/errors/ForbiddenPage.vue"),
      meta: { title: "Accès refusé" },
    },
    ...devRoutes,
    {
      path: "/:pathMatch(.*)*",
      name: "not-found",
      component: () => import("@/pages/errors/NotFoundPage.vue"),
      meta: { title: "Page introuvable" },
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.ensureLoaded();

  // Le statut du club n'est lu que pour les pages qui l'exigent.
  let clubStatus: VerificationStatus | null = null;
  if (to.meta.requiresVerifiedClub && auth.user?.role === "club") {
    const club = useClubStore();
    await club.ensureLoaded().catch(() => undefined);
    clubStatus = club.status;
  }

  return resolveGuard(to, {
    isAuthenticated: auth.isAuthenticated,
    role: auth.user?.role ?? null,
    clubStatus,
  });
});

router.afterEach((to) => {
  const title = typeof to.meta.title === "string" ? to.meta.title : null;
  document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
});

declare module "vue-router" {
  interface RouteMeta {
    /** Titre de la page, utilisé pour `document.title`. */
    title?: string;
    /** Page réservée aux utilisateurs connectés. */
    requiresAuth?: boolean;
    /** Page réservée aux visiteurs (connexion, inscription). */
    guestOnly?: boolean;
    /** Page réservée à ces rôles (implique d'être connecté). */
    roles?: Role[];
    /** Page réservée aux clubs dont le numéro FFHB est vérifié. */
    requiresVerifiedClub?: boolean;
  }
}
