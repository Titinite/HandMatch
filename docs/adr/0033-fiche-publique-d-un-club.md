# ADR-0033 : Fiche publique d'un club

- **Statut** : Acceptée
- **Date** : 2026-12-20
- **Tickets** : HM-24

## Contexte

Un joueur ou un entraîneur consulte la fiche d'un club avant de candidater. Le badge « Club vérifié FFHB » est la principale garantie de confiance : la fiche ne doit exister que pour un club réellement vérifié, sans révéler l'existence des autres.

## Décision

- **`GET /clubs/:slug`, publique.** L'URL est lisible et l'identifiant interne ne sort pas.
- **Visibilité** par la règle `isPubliclyVisible` : un club en attente, refusé, suspendu, supprimé ou inconnu donne le même 404 (même code, même message). Un visiteur ne peut pas savoir qu'un club existe.
- **Slug fixé à la création**, jamais recalculé : un renommage ne casse pas les liens partagés. Construit sur le nom, puis nom et ville, puis un numéro, avec nouvelle tentative sur la contrainte d'unicité. Les segments de l'API (`me`, `register`, `levels`) sont réservés.
- **Réponse en liste fermée** : aucune donnée interne (email de contact, compte, statut, motif de vérification, identifiants).
- **Région déduite du code INSEE** de la commune par une table fixe (département vers région), plutôt que de modifier l'import des communes. `null` pour un club sans commune et pour les collectivités d'outre-mer.
- **Statistiques calculées à la lecture** ; offres actives et membres à 0 jusqu'à leur livraison. Le logo reste à `null` jusqu'au ticket de téléversement.
- **Côté frontend, la page vit sous `/clubs/:slug`** (au pluriel) : `/club/statut` et `/club/profil` sont déjà des pages du compte club.

## Alternatives envisagées

- `GET /clubs/:id` avec l'UUID : l'identifiant interne devient public et l'URL est illisible.
- Slug recalculé à chaque renommage : les liens partagés cessent de fonctionner.
- Un 403 pour un club non vérifié : révèle qu'il existe.
- Stocker la région à l'import des communes : réimport et migration pour une donnée qui se déduit.

## Conséquences

- La liste des clubs (HM-25) réutilise le slug pour ses liens.
- Une migration ajoute `clubs.slug` ; les clubs de développement existants reçoivent un slug provisoire (`club-xxxxxxxx`), les seeds produisent des slugs lisibles après un reset.
- La table des régions est à mettre à jour si le découpage change.
