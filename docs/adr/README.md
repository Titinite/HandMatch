# Décisions techniques (ADR)

Un ADR (Architecture Decision Record) consigne une décision structurante : son contexte, le choix retenu, les alternatives écartées et les conséquences. Il permet de retrouver _pourquoi_ une décision a été prise.

## Quand écrire un ADR

Dès qu'une décision est difficile à défaire ou qu'elle structure le projet : choix d'une technologie, d'une architecture, d'une règle de sécurité ou d'une règle produit qui contraint le code.

## Comment

1. Copier `template.md` vers `NNNN-titre-en-kebab-case.md` (numéro suivant).
2. Le rédiger dans la **même PR** que le changement concerné.
3. Ajouter une ligne à l'index ci-dessous.

Un ADR n'est **jamais réécrit**. Pour changer de décision, on écrit un nouvel ADR et on passe l'ancien au statut « Remplacée par ADR-NNNN ».

## Index

| N°                                                           | Décision                                                          | Statut   |
| ------------------------------------------------------------ | ----------------------------------------------------------------- | -------- |
| [0001](0001-monorepo.md)                                     | Monorepo (frontend, backend, docs)                                | Acceptée |
| [0002](0002-conventions-git.md)                              | Conventions Git et protection de `main`                           | Acceptée |
| [0003](0003-typescript-strict.md)                            | TypeScript strict partout                                         | Acceptée |
| [0004](0004-npm-node-postgresql.md)                          | npm, Node 24 LTS et PostgreSQL 17                                 | Acceptée |
| [0005](0005-docker-compose-watch.md)                         | Docker Compose avec `watch`                                       | Acceptée |
| [0006](0006-pg-sans-orm.md)                                  | Accès à la base via `pg`, sans ORM                                | Acceptée |
| [0007](0007-migrations-sql.md)                               | `node-pg-migrate` avec migrations SQL                             | Acceptée |
| [0008](0008-argon2id.md)                                     | Hash des mots de passe en Argon2id                                | Acceptée |
| [0009](0009-pas-de-messagerie-beta.md)                       | Pas de messagerie interne pendant la bêta                         | Acceptée |
| [0010](0010-verification-ffhb-manuelle.md)                   | Vérification FFHB manuelle                                        | Acceptée |
| [0011](0011-conventions-frontend.md)                         | Conventions frontend et accessibilité des tokens                  | Acceptée |
| [0012](0012-configuration-et-secrets.md)                     | Configuration par variables d'environnement validées au démarrage | Acceptée |
| [0013](0013-authentification-par-jwt-en-cookie.md)           | Authentification par JWT en cookie httpOnly                       | Acceptée |
| [0014](0014-authentification-cote-frontend.md)               | Authentification côté frontend                                    | Acceptée |
| [0015](0015-socle-de-securite-de-l-api.md)                   | Socle de sécurité de l'API                                        | Acceptée |
| [0016](0016-integration-continue-github-actions.md)          | Intégration continue avec GitHub Actions                          | Acceptée |
| [0017](0017-securite-des-dependances-et-des-images.md)       | Sécurité des dépendances et des images Docker                     | Acceptée |
| [0018](0018-regles-d-acces-selon-le-statut-du-club.md)       | Règles d'accès selon le statut de vérification du club            | Acceptée |
| [0019](0019-protection-csrf-et-analyse-codeql.md)            | Protection CSRF et analyse CodeQL sans les tests                  | Acceptée |
| [0020](0020-verification-manuelle-des-clubs.md)              | Vérification manuelle des clubs : transitions et journal          | Acceptée |
| [0021](0021-modification-du-profil-du-club.md)               | Modification du profil du club et nouvelle vérification           | Acceptée |
| [0022](0022-organisation-du-code.md)                         | Organisation du code (pages par domaine, seeds)                   | Acceptée |
| [0023](0023-modele-de-donnees-des-profils.md)                | Modèle de données des profils                                     | Acceptée |
| [0024](0024-age-et-statut-majeur-mineur.md)                  | Calcul de l'âge et du statut majeur/mineur                        | Acceptée |
| [0025](0025-referentiel-des-communes.md)                     | Référentiel des communes                                          | Acceptée |
| [0026](0026-distance-rayon-et-localisation-approximative.md) | Distance, rayon et localisation approximative                     | Acceptée |
| [0027](0027-rattachement-aux-communes.md)                    | Rattachement des clubs et des profils aux communes                | Acceptée |
| [0028](0028-champ-de-selection-de-commune.md)                | Champ de sélection de commune                                     | Acceptée |
| [0029](0029-inscription-des-profils-majeurs.md)              | Inscription des profils majeurs                                   | Acceptée |
| [0030](0030-parcours-d-inscription-en-deux-etapes.md)        | Parcours d'inscription en deux étapes                             | Acceptée |
| [0031](0031-modification-de-son-profil.md)                   | Modification de son propre profil                                 | Acceptée |
| [0032](0032-formulaire-de-profil-adaptatif.md)               | Formulaire de profil adaptatif                                    | Acceptée |
| [0033](0033-fiche-publique-d-un-club.md)                     | Fiche publique d'un club                                          | Acceptée |
| [0034](0034-liste-publique-des-clubs.md)                     | Liste publique des clubs                                          | Acceptée |
| [0035](0035-historique-de-carriere.md)                       | Historique de carrière                                            | Acceptée |
| [0036](0036-fiche-d-un-profil-vue-club.md)                   | Fiche d'un profil (vue club)                                      | Acceptée |
| [0037](0037-liste-des-profils-vue-club.md)                   | Liste des profils (vue club)                                      | Acceptée |
| [0038](0038-genre-des-profils.md)                            | Genre des profils                                                 | Acceptée |
| [0039](0039-champs-entraineurs-et-benevoles.md)              | Champs des entraîneurs et des bénévoles                           | Acceptée |
