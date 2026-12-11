# ADR-0014 : Authentification côté frontend

- **Statut** : Acceptée
- **Date** : 2026-12-11
- **Tickets** : HM-14

## Contexte

La session est portée par un cookie `httpOnly` (ADR-0013). Le frontend doit connaître l'état de connexion pour afficher le menu et protéger les pages, sans jamais manipuler le jeton.

## Décision

- Le jeton n'est jamais lu ni stocké par le JavaScript : ni `localStorage`, ni `sessionStorage`. Le navigateur envoie le cookie automatiquement ; le frontend interroge `GET /auth/me` pour connaître l'utilisateur.
- Un store Pinia (`stores/auth.ts`) porte l'utilisateur courant. La session est chargée une seule fois, avant la première navigation (`ensureLoaded`). Une réponse 401 signifie « visiteur ». Si l'API est injoignable, le chargement est retenté à la navigation suivante.
- Les pages déclarent leurs règles d'accès dans `meta` : `requiresAuth`, `guestOnly`, `roles`. La décision est prise par une fonction pure (`router/guards.ts`, `resolveGuard`), testée sans navigateur.
- Le paramètre `redirect` (retour après connexion) n'accepte que des chemins internes (`safeRedirect`), pour éviter une redirection vers un autre site.
- Les gardes servent à l'expérience utilisateur ; la sécurité réelle reste côté backend (`requireAuth`, `requireRole`).
- Les formulaires valident côté client par confort, mais le serveur reste la source de vérité : ses erreurs sont rattachées aux champs (`composables/useFormErrors.ts`).

## Alternatives envisagées

- Jeton stocké dans `localStorage` : lisible par tout script injecté (XSS), écarté.
- Garde par page (`onMounted`) : logique dispersée et affichage furtif de pages protégées, écarté.

## Conséquences

- Un utilisateur dont la session expire n'est détecté qu'au prochain appel API (401) ou au rechargement ; la gestion globale d'un 401 en cours de navigation sera ajoutée avec les premières pages métier.
- Toute nouvelle page protégée se déclare uniquement avec les `meta` de sa route.
