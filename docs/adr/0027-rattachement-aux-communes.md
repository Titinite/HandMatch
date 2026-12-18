# ADR-0027 : Rattachement des clubs et des profils aux communes

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-37

## Contexte

Le référentiel des communes (ADR-0025) permet la recherche par distance, à condition que les clubs et les profils y soient rattachés plutôt que de porter une ville en texte libre.

## Décision

- **`communeId` remplace la ville saisie** dans l'API (inscription et modification du club). La ville n'est plus un champ libre.
- **`clubs.city` est conservée**, copie du nom de la commune faite par le serveur : les listes, l'administration et les réponses d'API n'ont pas à joindre la table des communes. Une `city` envoyée par le client est ignorée.
- **`clubs.commune_id` est nullable** : les clubs créés avant le référentiel n'ont pas de commune. L'API l'exige pour tout nouveau club ou toute modification de commune.
- **`profiles.commune_id`** reçoit sa clé étrangère. Aucune route de profil n'existe encore : les tickets d'inscription et d'édition de profil utiliseront `communeId`.
- **Commune inconnue** : 400 `VALIDATION_ERROR` sur le champ `communeId`, affichable sous le champ du formulaire.
- **Seeds** : ils retrouvent la commune par son nom et exigent que le référentiel soit importé.

## Alternatives envisagées

- Supprimer `clubs.city` : oblige une jointure partout pour un simple libellé.
- Rendre `clubs.commune_id` obligatoire : impossible sans migration de données sur des clubs existants.

## Conséquences

- Le formulaire d'inscription du club et la page de profil passent à un champ d'autocomplétion de commune (même ticket, partie frontend).
