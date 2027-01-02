# ADR-0038 : Genre des profils

- **Statut** : Acceptée
- **Date** : 2027-01-02
- **Tickets** : HM-160

## Contexte

Les équipes d'un club ont un niveau et un genre (masculin, féminin, mixte), mais les profils n'en avaient pas : la recherche et la mise en relation (« équipe féminine du club X cherche une joueuse ») ne pouvaient pas filtrer correctement. Le genre est une donnée personnelle, sans être une donnée sensible au sens strict du RGPD : il est limité au nécessaire.

## Décision

- **Trois valeurs** : `masculin`, `feminin`, `non_precise`. « Mixte » n'existe que pour les équipes, pas pour les personnes. La contrainte est un `CHECK` sur du texte (pas d'ENUM), comme les autres listes du projet.
- **Obligatoire à l'inscription** : le client choisit explicitement, « sans précision » restant possible. L'exigence est dans l'API (400 sur le champ `gender`) ; la base garde `non_precise` par défaut pour que les profils existants et les insertions directes restent valides, sans migration de données.
- **Modifiable** par son propriétaire (`PATCH /profiles/me`).
- **Visibilité** : affiché sur la **fiche** aux clubs vérifiés, aux administrateurs et au propriétaire (aperçu de sa fiche) ; **jamais sur les cartes de liste**. Un test vérifie son absence de la liste. Il est destiné à servir de filtre dans l'epic Recherche avancée, sans apparaître dans les réponses de liste.
- **Non renvoyé** à l'inscription : la réponse reste minimale.

## Alternatives envisagées

- Facultatif : le filtre devrait traiter un cas « non renseigné » ; le choix explicite avec « sans précision » est plus simple et plus honnête.
- Masculin et féminin seulement : impose un choix binaire à des personnes qui ne s'y reconnaissent pas.
- Jamais affiché, filtre uniquement : le plus minimal, mais une fiche sans genre gêne des clubs qui recrutent pour une équipe féminine ou masculine.

## Conséquences

- Les filtres de recherche (HM-97) pourront cibler le genre ; un profil « sans précision » n'est retenu ni par « masculin » ni par « féminin ».
- Les profils mineurs (epic Protection des mineurs) décideront si le genre reste visible pour eux.
- Les formulaires d'inscription et de modification affichent le champ (PR 2).
