# ADR-0031 : Modification de son propre profil

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-39

## Contexte

Un joueur, un entraîneur ou un bénévole complète son profil après l'inscription pour être visible des clubs. Les règles sensibles : personne ne modifie le profil d'un autre, la date de naissance (donc le statut de mineur) ne se corrige pas depuis l'API, et les champs de joueur ne concernent pas les autres rôles.

## Décision

- **`GET` et `PATCH /profiles/me`** : le profil est celui de la session. Aucun identifiant de profil n'est accepté, donc la propriété est garantie par construction plutôt que vérifiée après coup.
- **Champs inconnus ignorés** (`id`, `userId`, `slug`, `status`, `role`, `dateOfBirth`, `age`) et **colonnes modifiables en liste fermée** dans le repository. Un corps sans champ modifiable est refusé.
- **Date de naissance et âge** : jamais modifiables. L'âge est calculé à la lecture (ADR-0024) et la date n'est jamais renvoyée. Une correction passe par le support.
- **Postes réservés aux joueurs**, selon le rôle lu en base (pas celui du cookie). Une liste vide reste acceptée pour les autres rôles.
- **Téléphone** : mobile français uniquement (06, 07), normalisé en `+33...` à l'écriture. Un seul format en base facilite la recherche et l'export des données personnelles.
- **Commune** validée contre le référentiel (ADR-0027) ; on peut la changer, pas la retirer. La ville est déduite, jamais saisie.
- **Postes et niveaux recherchés** : les listes envoyées remplacent les existantes, dans la transaction qui verrouille le profil.

## Alternatives envisagées

- `PATCH /profiles/:id` avec contrôle de propriété : une erreur de contrôle devient une faille.
- Cumuler (ajouter/retirer) les postes : plus d'endpoints pour un gain nul, la liste fait au plus 7 éléments.

## Conséquences

- Les champs propres aux entraîneurs et aux bénévoles (HM-50) étendent ce même endpoint.
- La photo (HM-40) et la carrière (HM-41) auront leurs propres routes.
- Le profil public vu par les clubs (HM-43) sera une autre représentation, sans téléphone ni nom de famille selon l'âge.
