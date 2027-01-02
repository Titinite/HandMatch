# Base de données

PostgreSQL 17, accès via `pg` (requêtes paramétrées, sans ORM). Le schéma est géré uniquement par des migrations versionnées : **aucune modification manuelle de la base**.

## Outil de migrations

[`node-pg-migrate`](https://salsita.github.io/node-pg-migrate/) avec des migrations en **SQL**.

Choix : outil dédié à PostgreSQL, cohérent avec l'accès direct par `pg`, et des fichiers SQL lisibles et relisables sans code intermédiaire.

## Commandes

À lancer dans le conteneur `backend` (la stack doit tourner) :

```bash
docker compose exec backend npm run migrate:up           # applique toutes les migrations
docker compose exec backend npm run migrate:down -- 1    # annule la dernière migration
docker compose exec backend npm run migrate:down -- 2    # annule les deux dernières
docker compose exec backend npm run seed                 # comptes de test (dev uniquement)
docker compose exec backend npm run seed:clubs           # clubs de test (dev uniquement)
```

## Créer une migration

Créer le fichier `backend/migrations/AAAAMMJJHHMMSS_nom-en-kebab-case.sql` (heure UTC) :

```sql
-- Up Migration

-- Down Migration
```

Règles :

- Chaque migration a un `Up` **et** un `Down` fonctionnels (le `Down` défait exactement le `Up`).
- Une migration déjà fusionnée dans `main` n'est **jamais modifiée** : on en ajoute une nouvelle.
- Une migration = un changement cohérent (une table, un index, une évolution).

## Conventions de nommage

| Élément                    | Règle                                                        | Exemple                  |
| -------------------------- | ------------------------------------------------------------ | ------------------------ |
| Tables et colonnes         | `snake_case`, pluriel pour les tables                        | `users`, `password_hash` |
| Clé primaire               | `id uuid DEFAULT gen_random_uuid()`                          |                          |
| Dates                      | `timestamptz`, `created_at` et `updated_at` sur chaque table |                          |
| Clé étrangère              | `<table_cible_singulier>_id`                                 | `club_id`                |
| Contrainte unique          | `<table>_<colonne>_key`                                      | `users_email_key`        |
| Contrainte de vérification | `<table>_<colonne>_check`                                    | `users_role_check`       |
| Clé étrangère (contrainte) | `<table>_<colonne>_fkey`                                     | `offers_club_id_fkey`    |
| Index                      | `<table>_<colonnes>_idx`                                     | `offers_club_id_idx`     |
| Déclencheur `updated_at`   | `<table>_set_updated_at` (fonction `set_updated_at()`)       | `users_set_updated_at`   |

## Choix de conception

- Emails en `citext` : unicité insensible à la casse garantie par la base.
- Rôles en `text` avec contrainte `CHECK` plutôt qu'un type `ENUM` : plus simple à faire évoluer.
- Mots de passe hashés en Argon2id (`@node-rs/argon2`). Le seed utilise un mot de passe de développement connu : il est interdit en production.

## Tables des clubs

### `clubs`

Un club par compte propriétaire (`user_id`, rôle `club` : vérifié par le service à l'inscription, pas par la base).

| Colonne                                                                     | Type          | Remarque                                                                                                                                                       |
| --------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                        | `uuid`        | Clé primaire                                                                                                                                                   |
| `user_id`                                                                   | `uuid`        | Compte propriétaire ; unique ; suppression du compte en cascade                                                                                                |
| `name`, `city`                                                              | `text`        | Non vides                                                                                                                                                      |
| `ffhb_number`                                                               | `text`        | Unique, non vide, sans espace en début ou fin (protection contre l'usurpation)                                                                                 |
| `founded_on`                                                                | `date`        | Optionnel                                                                                                                                                      |
| `contact_email`                                                             | `citext`      | Insensible à la casse                                                                                                                                          |
| `logo_path`                                                                 | `text`        | Optionnel                                                                                                                                                      |
| `verification_status`                                                       | `text`        | `en_attente` (défaut), `verifie`, `refuse`, `suspendu`                                                                                                         |
| `verification_requested_at`                                                 | `timestamptz` | Début de la demande de vérification en cours : inscription, ou dernière modification du numéro FFHB d'un club vérifié ou refusé (départ de l'échéance de 48 h) |
| `verification_reviewed_by`, `verification_reviewed_at`, `verification_note` |               | Traçabilité de la vérification manuelle (ADR-0010) ; le relecteur passe à `NULL` si son compte est supprimé                                                    |
| `deleted_at`                                                                | `timestamptz` | Suppression logique                                                                                                                                            |

Index : `verification_status`, `city`, `name`.

`slug` (`text`, unique, `^[a-z0-9]+(-[a-z0-9]+)*$`) : identifiant de lecture de l'URL publique du club. Fixé à l'inscription à partir du nom (puis nom et ville, puis un numéro en cas de collision) et jamais modifié ensuite, pour que les liens partagés restent valables. Les segments `me`, `register` et `levels` sont réservés par l'API.

### `club_teams`

Équipes et niveaux d'un club (ex. « Séniors Régionale 1 », U18). `club_id` référence `clubs` en cascade : supprimer un club supprime ses équipes. `level` est optionnel, à préciser avec le ticket de gestion des équipes.
`gender` vaut `masculin`, `feminin` ou `mixte` (contrainte `club_teams_gender_check`) : un club peut avoir une équipe masculine et une féminine au même niveau.

### Choix

- Le numéro FFHB reste unique **même pour un club supprimé logiquement** : il ne peut pas être récupéré par un autre compte. La règle de libération ou d'anonymisation à la suppression du compte est à trancher dans le ticket dédié (HM-29).
- Les recherches par nom ou par ville s'appuient pour l'instant sur des index simples ; une recherche insensible à la casse ou par fragment demandera un index adapté, au ticket concerné.

### `club_verification_events`

Journal des décisions de vérification : `club_id` (cascade), `reviewed_by` (`NULL` si le compte de l'administrateur est supprimé), `decision` (`verifie`, `refuse`, ou `modification_ffhb` quand un club change son numéro FFHB), `previous_status`, `note` (obligatoire pour un refus, contrainte `club_verification_events_note_check`), `created_at`. Index sur `(club_id, created_at)`.

## Tables des profils

Profils des joueurs, entraîneurs et bénévoles ([ADR-0023](adr/0023-modele-de-donnees-des-profils.md)). Les tables de liaison (`profile_positions`, `profile_sought_levels`) et `legal_acceptances` n'ont pas de `created_at` / `updated_at` : elles sont immuables (on ajoute ou on retire une ligne).

### `profiles`

| Colonne                   | Type          | Notes                                                                                                                            |
| ------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `user_id`                 | `uuid`        | Unique, cascade. Le profil existe pour les rôles `joueur`, `entraineur`, `benevole` (règle applicative)                          |
| `first_name`, `last_name` | `text`        | Non vides. Le nom de famille n'est jamais montré aux autres utilisateurs                                                         |
| `date_of_birth`           | `date`        | Dans le passé. Sa visibilité dépend de l'âge (epic protection des mineurs)                                                       |
| `phone`                   | `text`        | Optionnel                                                                                                                        |
| `commune_id`              | `uuid`        | Sans clé étrangère jusqu'au référentiel des communes (HM-37)                                                                     |
| `gender`                  | `text`        | `masculin`, `feminin`, `non_precise` (défaut) ; `profiles_gender_check`. Montré aux clubs vérifiés sur la fiche, jamais en liste |
| `mobility_km`             | `integer`     | 0 à 200, 20 par défaut                                                                                                           |
| `about`                   | `text`        | 2 000 caractères maximum                                                                                                         |
| `is_available`            | `boolean`     | `false` par défaut                                                                                                               |
| `photo_path`              | `text`        | Optionnel                                                                                                                        |
| `slug`                    | `text`        | Unique, minuscules, chiffres et tirets ; construit sur le prénom, jamais le nom de famille                                       |
| `status`                  | `text`        | `actif` (défaut), `en_attente_consentement`, `desactive`, `suppression_demandee`                                                 |
| `deletion_requested_at`   | `timestamptz` | Date de la demande de suppression                                                                                                |

Index : `status`, `commune_id`.

### Tables liées

- `profile_positions` : postes (`gardien`, `ailier_gauche`, `ailier_droit`, `arriere_gauche`, `arriere_droit`, `demi_centre`, `pivot`), clé primaire `(profile_id, position)`.
- `profile_sought_levels` : niveaux recherchés, mêmes codes que `CLUB_LEVEL_CODES` (un test vérifie la cohérence).
- `profile_functions`, `profile_age_categories`, `profile_availability_slots` : fonctions, catégories d'âge encadrées et créneaux d'un entraîneur ou d'un bénévole ([ADR-0039](adr/0039-champs-entraineurs-et-benevoles.md)). Clé primaire `(profile_id, code)`, CHECK sur les codes (mêmes listes que `backend/src/domain/profile-staff.ts`), index sur le code pour les filtres. Colonne associée : `profiles.other_function_label` (60 caractères), le libellé de la fonction `autre`.
- `profile_qualifications` : diplômes déclarés (`title` de 100 caractères, `year` facultative de 1950 à 2100), non vérifiés.
- `career_entries` : carrière (`club_name`, `start_year`, `end_year`, `NULL` = en cours). `start_year <= end_year` (`career_entries_years_check`).
- `legal_acceptances` : preuve d'acceptation, clé primaire `(user_id, document, version)`, `document` vaut `cgu` ou `privacy`. Supprimée avec le compte.

### Tests des contraintes

`backend/src/db/schema.test.ts` vérifie les contraintes sur une vraie base. Il est ignoré sans `TEST_DATABASE_URL` (défini en CI). En local, depuis le conteneur (chaque test est annulé en fin de transaction) :

```bash
docker compose exec backend sh -c 'TEST_DATABASE_URL=$DATABASE_URL npx vitest run src/db/schema.test.ts'
```

## Référentiel des communes

Communes françaises avec coordonnées, pour la localisation, la mobilité et la recherche par distance ([ADR-0025](adr/0025-referentiel-des-communes.md)). Aucun service externe n'est appelé en fonctionnement normal : tout est importé en base.

### `communes`

| Colonne                 | Type               | Notes                                                                                         |
| ----------------------- | ------------------ | --------------------------------------------------------------------------------------------- |
| `insee_code`            | `text`             | Unique. 5 chiffres, ou `2A` / `2B` pour la Corse. Clé de l'import                             |
| `name`                  | `text`             | Nom d'affichage                                                                               |
| `search_name`           | `text`             | Nom normalisé (minuscules, sans accents ni ponctuation), indexé pour la recherche par préfixe |
| `latitude`, `longitude` | `double precision` | Centre de la commune. Jamais renvoyés par l'API publique : seulement des distances arrondies  |
| `population`            | `integer`          | Sert à classer les résultats de recherche                                                     |

### `commune_postal_codes`

Codes postaux d'une commune (plusieurs possibles), clé primaire `(commune_id, postal_code)`. Index sur `postal_code` pour la recherche par début de code.

### Import et source

- Commande : `npm run import:communes` (depuis le conteneur : `docker compose exec backend npm run import:communes`). Elle télécharge l'API Géo, valide chaque commune (zod), puis met à jour la base dans une transaction.
- **Rejouable** : mise à jour par code INSEE, seules les lignes modifiées sont écrites ; une seconde exécution consécutive ne change rien.
- **Aucune suppression** : une commune disparue de la source (fusion) reste en base, car un profil ou un club peut la référencer.
- **Garde-fou** : moins de 30 000 communes valides, l'import est annulé.
- **Source** : [API Géo](https://geo.api.gouv.fr/decoupage-administratif) (Direction interministérielle du numérique), données ouvertes issues de l'INSEE (découpage administratif) et d'OpenStreetMap (centres). Mention à conserver : « © les contributeurs d'OpenStreetMap, licence ODbL ». Les données ne sont pas versionnées dans le dépôt.

### Distance et rayon

- Fonction SQL `haversine_km(lat1, lon1, lat2, lon2)` : distance en km, `IMMUTABLE`, utilisable dans les jointures de recherche. Son équivalent TypeScript (`haversineKm`, `backend/src/domain/geo.ts`) est vérifié contre elle par `backend/src/db/geo.test.ts`.
- Recherche dans un rayon : `findCommunesWithinRadius` (`commune.repository.ts`). Une boîte englobante exploite l'index `communes_latitude_longitude_idx`, puis le calcul exact élimine les coins. Distances arrondies au km.
- Localisation approximative : `approximateLocation` ramène un point au centre d'une maille de N km (10 par défaut), pour les profils mineurs ([ADR-0026](adr/0026-distance-rayon-et-localisation-approximative.md)).

### Rattachement aux communes

- `clubs.commune_id` (nullable, `clubs_commune_id_fkey`) : la commune du club. `clubs.city` reste en base, copie du nom de la commune faite par le serveur, pour les listes et l'administration.
- `profiles.commune_id` : clé étrangère `profiles_commune_id_fkey` vers `communes`.
- Une commune référencée ne peut pas être supprimée (aucune suppression à l'import de toute façon).
