# ADR-0019 : Protection CSRF et analyse CodeQL sans les tests

- **Statut** : Acceptée
- **Date** : 2026-12-13
- **Tickets** : HM-156

## Contexte

La session est portée par un cookie ([ADR-0013](0013-authentification-par-jwt-en-cookie.md)). CodeQL signale « Missing CSRF middleware » : la protection existait (cookie `SameSite=Lax`, API en JSON, CORS strict) mais n'était pas explicite dans le code. CodeQL signalait aussi les serveurs Express créés dans les fichiers de test, à chaque nouveau test.

## Décision

- **Défense en profondeur sans jeton CSRF** : cookie `SameSite=Lax`, API en JSON uniquement (`express.json` ne lit que `application/json`, qu'un formulaire inter-sites ne peut pas envoyer sans préalable CORS), CORS restrictif ([ADR-0015](0015-socle-de-securite-de-l-api.md)), et un middleware qui refuse en 403 `CROSS_SITE_REQUEST` les requêtes modifiantes dont `Sec-Fetch-Site` vaut `cross-site` ou `same-site`, sauf si `Origin` figure dans `CORS_ORIGINS`.
- Les clients sans `Sec-Fetch-Site` (hors navigateur, ou navigateurs très anciens) sont acceptés : ils retombent sur `SameSite=Lax` et le JSON obligatoire.
- **CodeQL en configuration avancée** (`.github/workflows/codeql.yml`), qui exclut `**/*.test.ts`. Cela remplace la configuration par défaut retenue dans l'[ADR-0017](0017-securite-des-dependances-et-des-images.md).
- L'alerte « Missing CSRF middleware » sur `app.ts` est fermée avec justification : CodeQL ne reconnaît pas une protection maison.

## Alternatives envisagées

- Jeton CSRF (double soumission) : sûr, mais lourd à brancher côté frontend pour un risque déjà couvert.
- Fermer toutes les alertes sans rien changer : masque une protection non documentée.
- Garder la configuration par défaut et fermer les alertes de tests une à une : du bruit à chaque PR.

## Conséquences

- Si le frontend et l'API sont un jour servis depuis deux sites différents, lister l'origine du frontend dans `CORS_ORIGINS` ou revoir le choix d'un jeton.
- Un workflow CodeQL à maintenir (Dependabot met à jour l'action).
