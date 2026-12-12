# ADR-0017 : Sécurité des dépendances et des images Docker

- **Statut** : Acceptée
- **Date** : 2026-12-12
- **Tickets** : HM-155

## Contexte

La plateforme héberge des données personnelles, dont celles de mineurs. Les failles dans les dépendances et les images doivent être détectées et traitées sans dépendre d'une vérification manuelle.

## Décision

- **Dependabot** : mises à jour hebdomadaires pour npm (racine, backend, frontend), Docker, Docker Compose et GitHub Actions, avec regroupement des correctifs et montées mineures. Les montées majeures de Node, de PostgreSQL et de TypeScript au-delà de 6.1 sont ignorées et traitées par ticket.
- **Réglages GitHub** : alertes Dependabot, mises à jour de sécurité, secret scanning, push protection, signalement privé de vulnérabilités, `SECURITY.md`.
- **Trivy** : workflow `docker-scan.yml` (PR concernées, `main`, chaque lundi) sur les images backend, frontend et PostgreSQL. Échec sur les failles **critiques corrigeables**. Non obligatoire pour fusionner, pour ne pas bloquer des PR à cause de failles étrangères.
- **Action Trivy épinglée par SHA** : en mars 2026, les tags de `trivy-action` ont été détournés par une attaque sur la chaîne d'approvisionnement. Un SHA de commit est immuable ; Dependabot le met à jour.
- **CodeQL** : configuration par défaut de GitHub (gratuite sur dépôt public), sans workflow à maintenir.
- **Retire.js** : non retenu. Aucune bibliothèque JavaScript n'est embarquée hors npm (pas de CDN, polices hébergées par `@fontsource`). À réévaluer si ce n'est plus vrai.
- **Règle de traitement** : délais par gravité, routine et exceptions écrits dans `docs/securite-dependances.md`.
- Les PR de Dependabot sont exemptées de la vérification du titre (pas de clé Jira) ; les commits locaux restent contrôlés par commitlint.

## Alternatives envisagées

- Renovate : plus configurable, mais Dependabot est intégré à GitHub et suffit.
- Action Trivy référencée par tag : plus simple, mais exposée au détournement de tags.
- Workflow CodeQL versionné : plus visible, mais à maintenir.

## Conséquences

- Les actions tierces restantes (`gitleaks-action`) devraient aussi être épinglées par SHA ; à faire avec la première montée de version de l'action.
- Une faille critique corrigeable dans une image fait échouer le scan, mais pas la fusion : la routine hebdomadaire doit le surveiller.
