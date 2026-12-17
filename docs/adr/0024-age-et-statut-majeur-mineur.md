# ADR-0024 : Calcul de l'âge et du statut majeur/mineur

- **Statut** : Acceptée
- **Date** : 2026-12-17
- **Tickets** : HM-36

## Contexte

Le statut majeur/mineur gouverne la visibilité, le contact et le consentement sur toute la plateforme. La règle doit exister à un seul endroit, être testée et ne jamais venir du client.

## Décision

- **Seuils** (constantes de `backend/src/domain/age.ts`) : majorité à `ADULT_AGE = 18` ; accord d'un parent ou tuteur requis jusqu'à `PARENTAL_CONSENT_MAX_AGE = 15` inclus, donc pour tout profil de moins de 16 ans. C'est plus strict que le minimum légal (moins de 15 ans), par choix produit.
- **Tout mineur** (moins de 18 ans) a un profil à visibilité restreinte et un contact via son parent ou tuteur.
- **Calcul à la lecture** à partir de la date de naissance : aucun booléen n'est stocké, le passage à 18 ans change le statut sans intervention. Les effets de bord (notifications, droits) relèvent du ticket de passage à la majorité.
- **Dates en chaînes `AAAA-MM-JJ`** et jour courant en heure de Paris (`todayInParis`) : pas de décalage de fuseau possible. Un 29 février est fêté le 1er mars les années non bissextiles.
- **Date de naissance plausible** : date réelle, strictement passée (comme la contrainte SQL `profiles_date_of_birth_check`), au plus 100 ans. `dateOfBirthSchema` l'impose côté serveur.
- **Jamais fourni par le client** : les schémas Zod ignorent les champs inconnus ; `age`, `isMinor`, `requiresParentalConsent` et `requiresParentContact` sont calculés par `getAgeStatus` et exposés en lecture seule.
- **Frontend** : `frontend/src/domain/age.ts` reproduit le calcul pour l'affichage immédiat à l'inscription. Le serveur reste la référence.

## Alternatives envisagées

- Colonne `is_minor` en base : devient fausse le jour des 18 ans sans tâche planifiée.
- Bibliothèque de dates : inutile pour une règle de comparaison de trois nombres.
- Paquet partagé backend/frontend : trop lourd pour ~60 lignes ; la duplication est couverte par des tests identiques.

## Conséquences

- Les routes de profil (HM-38, HM-39) appellent `getAgeStatus` avec la date de naissance stockée.
- Les documents juridiques disent encore « moins de 15 ans » : leur alignement est suivi dans l'epic Protection des mineurs.
