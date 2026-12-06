# ADR-0013 : Authentification par JWT en cookie httpOnly

- **Statut** : Acceptée
- **Date** : 2026-12-06
- **Tickets** : HM-14

## Contexte

Toutes les fonctionnalités réservées (clubs, profils, candidatures, modération) dépendent d'une identité fiable et d'un contrôle d'accès par rôle. La plateforme héberge des données personnelles, dont celles de mineurs.

## Décision

- Session par JWT signé (HS256, bibliothèque `jose`), transporté dans un cookie `httpOnly`, `SameSite=Lax`, `Secure` en production. Durée : 7 jours (`SESSION_DURATION_DAYS`). Le jeton ne contient que l'identifiant et le rôle.
- Mots de passe hachés avec Argon2id (voir ADR-0008). Longueur : 12 à 128 caractères.
- Le rôle `admin` n'est jamais attribuable à l'inscription : le schéma de validation n'accepte que les cinq rôles publics.
- Connexion : même réponse 401 pour « email inconnu » et « mauvais mot de passe ». Un hash factice est vérifié quand l'email est inconnu, pour que le temps de réponse ne révèle pas l'existence d'un compte.
- Protection CSRF : `SameSite=Lax` et API JSON uniquement (un POST inter-sites n'embarque pas le cookie).
- Validation des entrées avec Zod ; toute erreur donne un 400 `VALIDATION_ERROR` avec le détail par champ.
- Contrôle d'accès par les middlewares `requireAuth` (401) et `requireRole(...)` (403).

## Alternatives envisagées

- Sessions côté serveur en base : déconnexion et révocation immédiates, mais une table et une requête de plus par appel. Écartées pour la bêta.
- JWT court avec jeton de rafraîchissement : plus sûr, mais plus de code, de tests et de rotation.

## Conséquences

- Un jeton volé reste valide jusqu'à son expiration. Changer `JWT_SECRET` déconnecte tous les utilisateurs en cas d'urgence.
- Si la modération doit suspendre un compte immédiatement, il faudra vérifier l'état du compte à chaque requête sensible ou passer à des sessions en base.
- L'inscription révèle qu'un email est déjà utilisé (409). Risque accepté pour la bêta : accès sur invitation (HM-138) et limitation de débit (HM-15).
- Vérification de l'email, réinitialisation du mot de passe et consentement parental restent à planifier avant la bêta.
