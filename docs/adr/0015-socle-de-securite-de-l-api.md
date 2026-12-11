# ADR-0015 : Socle de sécurité de l'API

- **Statut** : Acceptée
- **Date** : 2026-12-11
- **Tickets** : HM-15

## Contexte

HandMatch traite des données de personnes, dont des mineurs, et doit respecter le RGPD. Les protections de base doivent exister avant d'ajouter des fonctionnalités métier.

## Décision

- **En-têtes HTTP** : `helmet` avec sa configuration par défaut, `x-powered-by` désactivé.
- **CORS** : liste blanche dans `CORS_ORIGINS`, vide par défaut (aucune origine tierce). En développement, le proxy Vite rend les appels same-origin. En production, seules des origines `https` sont acceptées.
- **Limitation de débit** (`express-rate-limit`, compteurs en mémoire, par IP) : 300 requêtes par 15 minutes pour l'ensemble de l'API (`/health` exclu), 10 échecs de connexion par 15 minutes (les succès ne comptent pas), 5 inscriptions par heure. Dépassement : 429 `TOO_MANY_REQUESTS` avec `Retry-After`.
- **IP du client** : `TRUST_PROXY_HOPS` (0 par défaut) indique le nombre de proxys de confiance. Sans lui, derrière un proxy, tous les utilisateurs partageraient la même limite.
- **Validation** : toute entrée (body, query, params) est validée avec Zod dans le contrôleur. Une erreur de validation donne un 400 `VALIDATION_ERROR` ; un JSON malformé, un 400 `INVALID_JSON` ; un corps de plus de 100 ko, un 413 `PAYLOAD_TOO_LARGE`.
- **Erreurs** : les réponses 5xx ne contiennent jamais de stack trace ni de détail technique, quel que soit l'environnement.
- **Logs** : seuls la méthode, le chemin et le statut sont journalisés. Les erreurs sont sérialisées sans leurs propriétés supplémentaires (le champ `detail` de PostgreSQL contient l'email lors d'un doublon) et les champs sensibles sont masqués.
- **SQL** : requêtes paramétrées uniquement, vérifié en revue.
- **Dépendances** : `npm audit` exécuté sur le backend, le frontend et la racine ; les vulnérabilités critiques sont corrigées.

## Alternatives envisagées

- Stockage partagé des compteurs (Redis, PostgreSQL) : inutile tant qu'il n'y a qu'une instance de l'API.
- Vérification de l'en-tête `Origin` sur chaque requête qui modifie des données : défense en profondeur possible ; écartée pour l'instant, car `SameSite=Lax` et l'API JSON couvrent le risque CSRF (ADR-0013).

## Conséquences

- Les compteurs sont perdus au redémarrage et ne sont pas partagés entre instances : à revoir si l'API est répliquée.
- En production, `TRUST_PROXY_HOPS` et `CORS_ORIGINS` doivent être renseignés (HM-136).
- Les vulnérabilités modérées restantes du frontend (`glob`, `minimatch`, `editorconfig`, `js-beautify`, via `@vue/test-utils`) sont acceptées : outillage de test uniquement, jamais embarqué ; le correctif automatique imposerait une ancienne version de `@vue/test-utils`. Dependabot proposera la mise à jour en amont (HM-155).
