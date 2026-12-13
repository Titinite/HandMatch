# ADR-0020 : Vérification manuelle des clubs : transitions et journal

- **Statut** : Acceptée
- **Date** : 2026-12-13
- **Tickets** : HM-22

## Contexte

La vérification du numéro FFHB est manuelle ([ADR-0010](0010-verification-ffhb-manuelle.md)). Il faut un back-office réservé à l'administrateur, une trace de chaque décision et un moyen de créer le premier administrateur.

## Décision

- **Transitions** : un club `en_attente` est validé ou refusé ; un club `refuse` peut être revalidé après contestation. La suspension relève de l'epic modération. Les règles sont dans `domain/club-verification.ts`, testées pour chaque cas.
- **Journal** : table `club_verification_events` (club, administrateur, décision, statut précédent, motif, date), en plus des colonnes `verification_reviewed_*` du club qui portent la dernière décision. Un refus sans motif est refusé par l'API et par la base.
- **Concurrence** : la mise à jour du club est conditionnée au statut lu (`WHERE verification_status = ancien`) et écrite avec l'entrée de journal dans une transaction. Si le statut a changé, rien n'est écrit : 409 `CLUB_STATUS_CHANGED`.
- **Urgence** : calculée côté serveur (36 h : proche, 48 h : en retard), pour que la règle reste testée et identique quel que soit le client.
- **Accès** : toutes les routes `/admin/clubs` exigent une session et le rôle `admin`.
- **Premier administrateur** : script `npm run admin:create` (mot de passe saisi sans écho, confirmation en production), hors API.

## Alternatives envisagées

- Pas de table de journal : on perdrait l'historique dès la deuxième décision sur un même club.
- Décision définitive du refus : un club ayant mal saisi son numéro n'aurait aucune issue, son numéro étant déjà pris.

## Conséquences

- L'envoi de l'email de décision (ticket dédié) s'appuiera sur l'entrée de journal.
- L'interface devra pouvoir être réutilisée par l'epic modération pour la suspension.
