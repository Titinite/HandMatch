# HandMatch

[![CI](https://github.com/Titinite/HandMatch/actions/workflows/ci.yml/badge.svg)](https://github.com/Titinite/HandMatch/actions/workflows/ci.yml)

Plateforme web de mise en relation pour le handball amateur : recrutement de joueurs, entraîneurs et bénévoles par les clubs. Bêta prévue à Bordeaux, en développement.

## Stack

| Couche          | Technologies                                                     |
| --------------- | ---------------------------------------------------------------- |
| Frontend        | Vue 3, TypeScript, Vite, Pinia, Vue Router, Vitest               |
| Backend         | Node.js 24, Express 5, TypeScript, Zod, pino, Vitest + Supertest |
| Base de données | PostgreSQL 17 (accès `pg`, migrations SQL `node-pg-migrate`)     |
| Environnement   | Docker Compose (développement), GitHub Actions (CI)              |

## Prérequis

| Outil          | Version               | Usage                                                     |
| -------------- | --------------------- | --------------------------------------------------------- |
| Git            | récent                | Cloner le dépôt                                           |
| Docker Desktop | Compose v2.22 ou plus | Lancer l'application (frontend, backend, base de données) |
| Node.js        | 24 LTS                | Hooks Git et outils de qualité, hors Docker               |

Un éditeur est conseillé : VSCode, avec les extensions recommandées (`.vscode/extensions.json`).

## Installation

```bash
git clone https://github.com/Titinite/HandMatch.git
cd HandMatch
```

**1. Configuration.** Copie le fichier d'exemple. Ses valeurs sont factices et réservées au développement local (détail : [`docs/configuration.md`](docs/configuration.md)).

```bash
cp .env.example .env        # PowerShell : Copy-Item .env.example .env
```

**2. Démarrage.** La première construction des images prend quelques minutes.

```bash
docker compose up --build --watch
```

**3. Base de données.** Dans un second terminal, la stack tournant :

```bash
docker compose exec backend npm run migrate:up   # crée les tables
docker compose exec backend npm run seed         # comptes de test (développement uniquement)
```

**4. Vérification.**

| Service               | URL                                     |
| --------------------- | --------------------------------------- |
| Frontend (Vue + Vite) | http://127.0.0.1:5173                   |
| Backend (Express)     | http://127.0.0.1:3000/api/v1/health     |
| PostgreSQL            | 127.0.0.1:5432 (accès local uniquement) |

L'URL du backend doit répondre avec un état « ok », et le frontend afficher la page d'accueil.

**5. Outillage (hors Docker).** Installe les hooks Git et les dépendances des outils de qualité :

```bash
npm ci                      # à la racine : installe les hooks Git (Husky)
npm --prefix backend ci
npm --prefix frontend ci
```

### Comptes de test

Le seed crée un compte par rôle (`club`, `joueur`, `entraineur`, `benevole`, `parent`, `admin`) :

- e-mail : `<rôle>@handmatch.test` (par exemple `club@handmatch.test`) ;
- mot de passe : `HandMatch-dev-1`.

Ces comptes n'existent qu'en développement : le seed refuse de s'exécuter en production.

### Clubs de test

```bash
docker compose exec backend npm run seed:clubs
```

Crée dix clubs fictifs autour de Bordeaux, avec leurs équipes et leur journal de vérification : 6 vérifiés, 2 en attente (dont une demande « en retard » et une « proche de l'échéance »), 1 refusé et 1 suspendu. Le script est rejouable (un club déjà présent est ignoré) et refuse de s'exécuter en production.

- Chaque club a son compte `club-<nom>@handmatch.test` (mot de passe `HandMatch-dev-1`) ; « Handball Club Garonne » est rattaché au compte `club@handmatch.test`.
- Les numéros FFHB `9990001` à `9990010` sont factices : le préfixe `999` est réservé aux données de test.
- La liste complète est dans [`backend/src/db/seeds/clubs/data.ts`](backend/src/db/seeds/clubs/data.ts).

### Profils de test

```bash
docker compose exec backend npm run seed:profiles
```

Crée 22 profils fictifs autour de Bordeaux (15 joueurs, 4 entraîneurs, 3 bénévoles, tous majeurs) avec leur compte, leurs postes, niveaux recherchés, historique de carrière et acceptations légales. Il faut avoir importé les communes (`npm run import:communes`) avant. Le script est rejouable (un profil déjà présent est ignoré) et refuse de s'exécuter en production.

- Les comptes `joueur@`, `entraineur@` et `benevole@handmatch.test` reçoivent chacun un profil ; les autres ont des emails `prenom.nom@handmatch.test` (mot de passe `HandMatch-dev-1`).
- Six profils sont « non disponibles » et quatre sont incomplets, pour tester les états.
- Les téléphones sont dans la plage `06 39 98 xx xx`, réservée à la fiction.
- Les profils mineurs seront ajoutés avec l'epic Protection des mineurs.
- La liste complète est dans [`backend/src/db/seeds/profiles/data.ts`](backend/src/db/seeds/profiles/data.ts).

## Référentiel des communes

Les communes françaises (nom, codes postaux, coordonnées) sont importées en base depuis l'API Géo. À faire une fois par environnement, après les migrations, puis pour rafraîchir les données :

```bash
docker compose exec backend npm run import:communes
```

L'import est rejouable. Source et détails : [docs/database.md](docs/database.md#référentiel-des-communes).

### Arrêter et nettoyer

- `Ctrl+C` arrête la stack ; `docker compose down` supprime les conteneurs et conserve les données.
- `docker compose down -v` supprime aussi les données de la base (il faudra relancer migrations et seed).
- Le code source est synchronisé dans les conteneurs (`--watch`) : pas de reconstruction pour une modification de code. Une modification de `package.json` ou du verrou déclenche une reconstruction automatique.

## Structure du dépôt

```text
HandMatch/
├── backend/            API Node.js / Express
│   ├── migrations/     Migrations SQL (node-pg-migrate)
│   └── src/            routes, controllers, services, repositories, middlewares
├── frontend/           Application Vue.js
│   └── src/            pages, components, stores, router, composables
├── docs/               Documentation, ADR et livrables de conception
├── .github/            Workflows CI, Dependabot, modèle de PR
├── docker-compose.yml  Environnement de développement
└── .env.example        Variables d'environnement (valeurs factices)
```

Backend : architecture en couches (routes, controllers, services, repositories). Frontend : pages rangées par domaine dans `src/pages/<domaine>/` (voir [ADR-0022](docs/adr/0022-organisation-du-code.md)), composants de base dans `src/components/base`, tokens de design dans `src/assets/styles/tokens.css` ; les blocs d'un composant suivent l'ordre template, script, style. Les règles d'accès d'une page se déclarent dans les `meta` de sa route (`requiresAuth`, `guestOnly`, `roles`) : voir [ADR-0014](docs/adr/0014-authentification-cote-frontend.md).

## Scripts

À lancer avec `npm --prefix backend run <commande>` ou `npm --prefix frontend run <commande>`.

| Commande                                         | Backend | Frontend | Rôle                                                     |
| ------------------------------------------------ | :-----: | :------: | -------------------------------------------------------- |
| `lint` / `lint:fix`                              |    ✓    |    ✓     | Analyse ESLint, avec ou sans correction                  |
| `format` / `format:check`                        |    ✓    |    ✓     | Formatage Prettier                                       |
| `typecheck`                                      |    ✓    |    ✓     | Vérification TypeScript                                  |
| `test` / `test:watch`                            |    ✓    |    ✓     | Tests Vitest (une fois, ou en continu)                   |
| `build`                                          |    ✓    |    ✓     | Compilation (`dist/`)                                    |
| `dev`                                            |    ✓    |    ✓     | Serveur de développement (déjà lancé par Docker)         |
| `migrate:up` / `migrate:down` / `migrate:create` |    ✓    |          | Migrations (voir [`docs/database.md`](docs/database.md)) |
| `seed`                                           |    ✓    |          | Comptes de test (développement uniquement)               |
| `seed:clubs`                                     |    ✓    |          | Clubs de test (développement uniquement)                 |
| `seed:profiles`                                  |    ✓    |          | Profils de test (développement uniquement)               |

`npm run knip` (dans `backend/` ou `frontend/`) détecte le code, les exports et les dépendances inutilisés. La CI l'exécute à titre informatif.

Les commandes de base de données se lancent dans le conteneur : `docker compose exec backend npm run <commande>`.

### Hooks Git

À chaque commit, les hooks vérifient automatiquement les fichiers modifiés (ESLint et Prettier, via lint-staged) et le message de commit (commitlint). Les réglages VSCode du dépôt activent le formatage Prettier et les corrections ESLint à l'enregistrement.

## Intégration continue

Chaque PR déclenche GitHub Actions ([`.github/workflows`](.github/workflows)) :

| Job                       | Contrôle                                                |
| ------------------------- | ------------------------------------------------------- |
| Lint (backend, frontend)  | Format Prettier, ESLint, TypeScript                     |
| Tests (backend, frontend) | Vitest ; backend avec PostgreSQL éphémère et migrations |
| Build (backend, frontend) | Compilation, uniquement si lint et tests passent        |
| Titre de la PR            | Conventional Commits et clé Jira                        |
| Secrets (gitleaks)        | Aucun secret dans l'historique                          |
| Audit                     | `npm audit` (informatif, non bloquant)                  |
| Scan Docker (Trivy)       | Failles critiques des images (informatif, hebdomadaire) |
| CodeQL                    | Analyse statique du code (chaque PR et chaque lundi)    |

Pour reproduire un job en local, lance la commande correspondante (voir « Scripts »). Maintenance et sécurité des dépendances : [`docs/securite-dependances.md`](docs/securite-dependances.md). Pour signaler une faille : [`SECURITY.md`](SECURITY.md).

## Conventions

### Branches

Chaque branche part de `main` et porte la clé du ticket Jira : `feature/HM-<n>-description-courte` (aussi `fix/`, `chore/`, `docs/`).

Exemple : `feature/HM-9-init-repo-structure`

### Commits

[Conventional Commits](https://www.conventionalcommits.org/fr/) : `type(portée): description (HM-<n>)`, à l'impératif, avec la clé du ticket Jira à la fin du titre.

Types : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`.
Exemple : `feat(clubs): ajouter la création d'un club (HM-20)`

Le format est vérifié automatiquement à chaque commit (commitlint).

### Pull requests

- Une PR par ticket, titre au format Conventional Commits (il devient le message du commit après le squash).
- `main` est protégée : pas de push direct, PR obligatoire, historique linéaire.
- Merge en squash, branche supprimée après le merge.
- Les décisions techniques structurantes passent par un ADR, dans la même PR que le changement.

## Dépannage

| Problème                                                              | Cause et solution                                                                                                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Variable manquante, copier .env.example en .env`                     | Le fichier `.env` n'existe pas. Lance la copie de l'étape 1.                                                                                             |
| `port is already allocated`                                           | Un autre programme utilise le port (5432 pour PostgreSQL en général). Change `DB_PORT`, `BACKEND_PORT` ou `FRONTEND_PORT` dans `.env`, puis relance.     |
| `relation "users" does not exist` ou erreurs SQL au démarrage         | Les migrations n'ont pas été appliquées : `docker compose exec backend npm run migrate:up`.                                                              |
| Mot de passe de la base refusé après avoir changé `POSTGRES_PASSWORD` | Le volume garde l'ancien mot de passe. `docker compose down -v` puis relance (les données sont supprimées).                                              |
| Le backend refuse de démarrer (`JWT_SECRET`)                          | La clé doit faire 32 caractères minimum ; utilise la valeur de `.env.example` ou génère-en une (commande dans `.env.example`).                           |
| `--watch` n'est pas reconnu                                           | Compose trop ancien : mets Docker Desktop à jour (Compose v2.22 minimum).                                                                                |
| Les modifications de code ne sont pas prises en compte                | Relance avec `docker compose up --build --watch` (sans `--watch`, rien n'est synchronisé).                                                               |
| Les hooks Git ne s'exécutent pas                                      | `npm ci` n'a pas été lancé à la racine : relance-le, il réinstalle Husky.                                                                                |
| Caractères accentués cassés (`Ã©`) sous PowerShell 5.1                | Lis les fichiers avec `Get-Content -Encoding UTF8` ; les fichiers du dépôt sont en UTF-8 sans BOM, fins de ligne LF (`.gitattributes`, `.editorconfig`). |
| Conteneurs lents sous Windows                                         | Garde le dépôt dans le système de fichiers Windows ou WSL 2 selon ton réglage Docker Desktop, et vérifie que le backend WSL 2 est activé.                |

## Documentation

| Document                                                       | Contenu                                                                       |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`docs/adr`](docs/adr/README.md)                               | Décisions techniques (ADR)                                                    |
| [`docs/api.md`](docs/api.md)                                   | API et authentification                                                       |
| [`docs/database.md`](docs/database.md)                         | Schéma, conventions et migrations                                             |
| [`docs/configuration.md`](docs/configuration.md)               | Variables d'environnement, secrets et scan gitleaks                           |
| [`docs/securite-dependances.md`](docs/securite-dependances.md) | Maintenance et sécurité des dépendances                                       |
| [`docs/conception`](docs/conception)                           | Cahier des charges, charte graphique, juridique, maquettes, plan opérationnel |
| [`docs/administration.md`](docs/administration.md)             | Compte administrateur et vérification des clubs                               |
