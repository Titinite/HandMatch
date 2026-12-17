# ADR-0022 : Organisation du code

- **Statut** : Acceptée
- **Date** : 2026-12-17
- **Tickets** : HM-158

## Contexte

Le dossier `frontend/src/pages` regroupait toutes les pages à plat, et les seeds de la base se multipliaient à la racine de `backend/src/db`. Avec les profils, les offres et la modération à venir, la structure devait être fixée avant de grossir.

## Décision

**Frontend**

- `pages/<domaine>/` : une page par fichier `XxxPage.vue`, rangée par domaine (`home`, `auth`, `account`, `club`, `admin`, `errors`, `dev`). Un nouveau domaine fonctionnel crée un dossier.
- Le test d'une page ou d'un composant est à côté du fichier testé (`Xxx.test.ts`).
- `components/` : `base/` (composants génériques préfixés `Base`), `layout/` (en-tête, pied de page, gabarit principal, logo), puis un dossier par domaine (`club/`, `admin/`, `auth/`) pour les composants propres à ce domaine.
- `domain/` (règles métier pures), `stores/`, `services/`, `composables/`, `types/` restent à plat au niveau de `src/`.
- `pages/dev/` contient la page de référence des composants, disponible uniquement en développement.

**Backend**

- Architecture en couches conservée (`routes`, `controllers`, `services`, `repositories`, `schemas`, `domain`, `middlewares`) : lisible à la taille actuelle. À revoir (regroupement par fonctionnalité) si une couche dépasse une quinzaine de fichiers.
- Seeds : `db/seeds/<domaine>/` (`data.ts` pour les données, `run.ts` pour l'exécution, test à côté). Le code partagé est dans `db/seeds/shared.ts`.

**Outillage**

- `knip` détecte le code, les exports et les dépendances inutilisés (`npm run knip`, job CI informatif).

## Alternatives envisagées

- Regrouper le backend par fonctionnalité dès maintenant : refonte coûteuse sans gain tant que chaque couche reste petite.
- Supprimer la page de référence des composants : elle sert de documentation vivante et n'est pas livrée en production.

## Conséquences

- Les imports de pages passent par le routeur (chargement différé) : seul le chemin de `router/index.ts` change quand une page est déplacée.
- Une nouvelle page, un nouveau composant ou un nouveau seed se range selon cette règle ; la revue de PR s'y réfère.
