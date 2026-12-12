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
      { path: "/inscription-club", name: "club-register", component: page },
      { path: "/inscription-club/confirmation", name: "club-registered", component: page },
      { path: "/inscription-club", name: "club-register", component: page },
      { path: "/inscription-club/confirmation", name: "club-registered", component: page },
      { path: "/compte", name: "account", component: page },
    ],
  });
}
