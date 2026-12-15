# ADR-0021 : Modification du profil du club et nouvelle vérification

- **Statut** : Acceptée
- **Date** : 2026-12-15
- **Tickets** : HM-23

## Contexte

Un club complète et corrige son profil après l'inscription. Le numéro FFHB fonde la confiance (ADR-0010) : le modifier sans contrôle permettrait à un club vérifié de prendre l'identité d'un autre.

## Décision

- **Route** : `PATCH /clubs/me`, champs optionnels (nom, ville, numéro FFHB, date de création, email de contact), au moins un. Le club est déduit de la session ; les champs inconnus (`id`, statut) sont ignorés. Il n'existe pas de route par identifiant de club.
- **Numéro FFHB modifié** : le club repasse en `en_attente` (donc hors des listes publiques, ADR-0018), le motif précédent est effacé, la date de demande `verification_requested_at` est relancée, et une entrée `modification_ffhb` est écrite dans `club_verification_events` avec l'ancien et le nouveau numéro. L'administrateur la voit dans la file et l'historique ; l'email viendra avec HM-28.
- **Club refusé** : il peut corriger son numéro, ce qui rouvre la vérification.
- **Club suspendu** : aucune modification (403 `CLUB_SUSPENDED`) ; la suspension relève de la modération.
- **Atomicité** : lecture avec `FOR UPDATE`, mise à jour et journal dans une transaction. Les colonnes modifiables forment une liste fermée dans le code ; les valeurs sont toujours paramétrées.
- **Échéance de 48 h** : calculée depuis `verification_requested_at` et non depuis l'inscription, pour qu'un ancien club qui change de numéro ne soit pas « en retard » dès sa demande.
- **Email de contact** : distinct de l'email de connexion, qui ne change pas ici.

## Alternatives envisagées

- Bloquer toute modification du numéro : un club ayant mal saisi son numéro n'aurait aucun moyen de le corriger.
- Garder le statut `verifie` jusqu'à la décision de l'administrateur : un numéro non contrôlé resterait visible publiquement.
- Une colonne dédiée au type d'entrée du journal : la colonne `decision` accepte une valeur de plus, ce qui suffit pour le moment.

## Conséquences

- Le frontend du journal doit connaître la valeur `modification_ffhb`.
- La liste d'attente affiche la date de la demande, plus la date d'inscription.
