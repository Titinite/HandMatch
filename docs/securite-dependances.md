# Maintenance et sécurité des dépendances

## Outils

| Outil                                      | Rôle                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| Dependabot                                 | PR de mise à jour (npm, Docker, Actions) et alertes de sécurité           |
| `npm audit` (CI)                           | Contrôle des dépendances, informatif (échoue à partir de « haute »)       |
| Trivy (workflow Scan Docker)               | Failles critiques corrigeables dans les images, chaque PR et chaque lundi |
| CodeQL (configuration défaut)              | Analyse statique du code                                                  |
| Secret scanning, push protection, gitleaks | Aucun secret dans le dépôt (voir `docs/configuration.md`)                 |

## Routine

- **Chaque semaine (10 min)** : relire les PR Dependabot. Correctifs et montées mineures groupés, CI verte : fusion. Montée majeure : lire le changelog, puis fusionner ou ouvrir un ticket Jira.
- **Chaque mois (30 min)** : `npm outdated` et `npm audit` dans `frontend` et `backend`, relecture des alertes Dependabot et des exceptions ci-dessous.
- **Chaque trimestre** : vérifier les dates de fin de support de Node (https://nodejs.org/en/about/previous-releases) et de PostgreSQL (https://www.postgresql.org/support/versioning/), et ouvrir un ticket si une échéance approche.

## Délais de traitement selon la gravité

Le projet est mené par une seule personne : elle corrige tout, dans ces délais.

| Gravité  | Délai                       |
| -------- | --------------------------- |
| Critique | 48 heures                   |
| Haute    | 7 jours                     |
| Moyenne  | Au prochain passage mensuel |
| Basse    | Quand c'est pratique        |

Les alertes sur l'authentification (`jose`, `@node-rs/argon2`, `express`) sont traitées en premier, car la plateforme héberge des données de mineurs. Aucune alerte n'est ignorée sans une ligne d'explication dans la PR ou le ticket.

## Montées de version volontairement bloquées

| Dépendance   | Blocage          | Raison                                        | Reprise                                   |
| ------------ | ---------------- | --------------------------------------------- | ----------------------------------------- |
| TypeScript   | `>=6.1.0` ignoré | `typescript-eslint` ne le supporte pas encore | Quand `typescript-eslint` le supporte     |
| Node (image) | Majeure ignorée  | Changement de LTS : décision de projet        | Ticket avant la fin de support de Node 24 |
| PostgreSQL   | Majeure ignorée  | Exige une migration des données               | Ticket avant la fin de support de 17      |

## Exceptions acceptées

| Vulnérabilité                                                              | Gravité  | Raison                                                                                                               | Revue                                       |
| -------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `glob`, `minimatch`, `editorconfig`, `js-beautify` (via `@vue/test-utils`) | Modérée  | Outillage de test, non embarqué ; le correctif `--force` imposerait un `@vue/test-utils` obsolète                    | Quand `@vue/test-utils` publie un correctif |
| CVE-2025-68121 (Go `stdlib` dans `gosu`, image `postgres:17-alpine`)       | Critique | Défaut de l'image officielle, non corrigeable ici ; `gosu` ne fait aucune connexion TLS. Ignorée dans `.trivyignore` | 2027-01-31 (expiration automatique)         |

## Si une action GitHub tierce est compromise

Considérer tous les secrets accessibles au workflow comme exposés et les remplacer. Les actions tierces sont épinglées par SHA pour limiter ce risque (ADR-0017).
