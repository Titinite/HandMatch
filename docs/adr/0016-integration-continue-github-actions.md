# ADR-0016 : Intégration continue avec GitHub Actions

- **Statut** : Acceptée
- **Date** : 2026-12-12
- **Tickets** : HM-17

## Contexte

Même en développement solo, `main` ne doit recevoir que du code qui passe le lint, les tests et le build. Le dépôt est public : GitHub Actions est gratuit et sans quota gênant.

## Décision

- Workflow `ci.yml`, déclenché sur chaque pull request et sur chaque push vers `main`. Jobs : lint (format, ESLint, TypeScript), tests, build, audit des dépendances, scan de secrets. Lint, build et audit utilisent une matrice backend et frontend.
- Les tests backend tournent contre un PostgreSQL 17 éphémère (service du job), après application des migrations : une migration cassée fait échouer la CI.
- `build` ne démarre que si le lint et les tests passent (`needs`). Cache npm via `actions/setup-node`.
- Workflow `pr-title.yml` : le titre de la PR est validé avec la configuration commitlint du dépôt (Conventional Commits et clé Jira), car il devient le message du commit après le squash. Il est séparé de la CI pour se relancer à chaque modification du titre sans relancer les jobs lourds.
- Scan de l'historique avec gitleaks (`gitleaks-action`, sans licence : dépôt sur un compte personnel).
- `npm audit --audit-level=high` en job séparé, **non obligatoire** pour fusionner : une faille publiée un jour donné ne doit pas bloquer des PR sans rapport. Il reste visible sur chaque PR.
- Permissions minimales (`contents: read`), délai maximal par job, annulation des exécutions obsolètes d'une même branche.
- La protection de `main` exige : Lint, Tests, Build (backend et frontend), Titre de la PR et Secrets.

## Alternatives envisagées

- Un seul job séquentiel : plus simple, mais plus lent et moins lisible en cas d'échec.
- Audit obligatoire : plus strict, mais bloque les PR à cause de failles étrangères au changement.

## Conséquences

- Les noms des jobs sont référencés par la protection de `main` : les renommer impose de mettre à jour les vérifications obligatoires.
- Les versions des actions sont mises à jour par Dependabot (HM-155).
- Le scan d'images Docker (Trivy) et l'analyse statique (CodeQL) seront ajoutés dans HM-155.
