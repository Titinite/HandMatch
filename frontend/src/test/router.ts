import { createMemoryHistory, createRouter } from "vue-router";

const page = { render: () => null };

/** Routeur minimal pour les tests de composants (pas de chargement de pages réelles). */
export function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "home", component: page },
      { path: "/connexion", name: "login", component: page },
      { path: "/inscription", name: "register", component: page },
      { path: "/inscription-joueur", name: "profile-register", component: page },
      { path: "/inscription-joueur/conditions", name: "profile-terms", component: page },
      { path: "/inscription-club", name: "club-register", component: page },
      { path: "/club/statut", name: "club-status", component: page },
      { path: "/club/profil", name: "club-profile", component: page },
      { path: "/clubs", name: "club-list", component: page },
      { path: "/clubs/:slug", name: "club-public", component: page },
      { path: "/profils", name: "profile-list", component: page },
      { path: "/profils/:slug", name: "profile-public", component: page },
      { path: "/admin/clubs", name: "admin-clubs", component: page },
      { path: "/admin/clubs/:id", name: "admin-club-detail", component: page },
      { path: "/compte", name: "account", component: page },
      { path: "/profil/modifier", name: "profile-edit", component: page },
    ],
  });
}
