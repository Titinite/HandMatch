# ADR-0025 : Référentiel des communes

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-37

## Contexte

La localisation et la mobilité (en km) sont au cœur du produit : fiches, filtres de recherche par distance, localisation approximative des mineurs. Il faut un référentiel de communes avec coordonnées, sans appeler un service externe à chaque requête.

## Décision

- **Données importées en base** depuis l'API Géo (données ouvertes INSEE et OpenStreetMap), par un script rejouable ; rien n'est versionné dans le dépôt public.
- **Deux tables** : `communes` (une ligne par code INSEE) et `commune_postal_codes` (une commune peut avoir plusieurs codes postaux ; index de recherche par préfixe).
- **Recherche par préfixe sur un nom normalisé** (`search_name`), calculé par l'application à l'import et à la saisie avec la même fonction (`normalizeSearchText`) : insensible à la casse et aux accents, sans extension PostgreSQL. La population départage les homonymes.
- **Import par mise à jour** sur le code INSEE, sans suppression : les identifiants restent stables pour les profils et les clubs qui référencent une commune.
- **Pas de PostGIS** à ce stade : la distance (Haversine) et le rayon se calculent avec des colonnes `double precision` ; à reconsidérer si la recherche par rayon devient lente.
- **Coordonnées jamais exposées** par l'API publique : seulement des distances arrondies.

## Alternatives envisagées

- Appeler l'API Géo à chaque requête : dépendance externe, latence et quotas dans le chemin critique.
- Fichier de communes versionné dans le dépôt : 35 000 lignes de données externes à maintenir à la main.
- `unaccent` et `pg_trgm` : extensions en plus pour un besoin de recherche par préfixe.

## Conséquences

- Les tables sont à charger une fois par environnement (`npm run import:communes`) avant toute fonctionnalité de localisation.
- Les profils et les clubs seront rattachés au référentiel dans un second temps (même ticket), avec la clé étrangère sur `profiles.commune_id`.
