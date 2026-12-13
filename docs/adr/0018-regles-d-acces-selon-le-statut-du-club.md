# ADR-0018 : Règles d'accès selon le statut de vérification du club

- **Statut** : Acceptée
- **Date** : 2026-12-13
- **Tickets** : HM-21

## Contexte

Un club n'est utilisable qu'une fois son numéro FFHB vérifié à la main ([ADR-0010](0010-verification-ffhb-manuelle.md)). Le statut (`en_attente`, `verifie`, `refuse`, `suspendu`) doit piloter l'accès de façon centralisée, sans que chaque fonctionnalité répète la règle.

## Décision

- **Une seule source de règles** : `backend/src/domain/club-status.ts` (`isPubliclyVisible`, `canPublishOffers`), testée pour chaque statut.
- **Middleware `requireVerifiedClub`** pour toute action réservée aux clubs vérifiés : 403 `CLUB_NOT_VERIFIED`, avec le statut en `details`. `requireClub` charge le club sans exiger de statut.
- **Le statut est lu en base à chaque requête**, jamais dans le jeton de session ni dans la requête : un changement de statut (vérification, suspension) s'applique immédiatement.
- **Visibilité publique** : seuls les clubs `verifie` (et non supprimés) sont exposés par les endpoints publics, qui doivent passer par `isPubliclyVisible`.
- `GET /clubs/me` donne au club son statut ; le motif n'est renvoyé que pour `refuse` et `suspendu`.
- **Frontend** : bandeau de statut réutilisable, page `/club/statut`, garde de route `requiresVerifiedClub`. En cas d'échec de lecture du statut, la garde refuse l'accès (échec fermé). La garde est une aide d'interface : l'API reste la protection réelle.

## Alternatives envisagées

- Statut dans le jeton de session : évite une requête, mais un club suspendu garderait son accès jusqu'à l'expiration du jeton (7 jours).
- Règle répétée dans chaque endpoint : risque d'oubli, donc de fuite d'un club non vérifié.

## Conséquences

- Une lecture en base de plus par requête réservée aux clubs : négligeable à l'échelle de la bêta.
- Les tickets des listes et fiches publiques (HM-24, HM-25) et des offres doivent utiliser ces règles et tester le comportement de chaque statut.
