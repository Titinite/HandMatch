# ADR-0035 : Historique de carrière

- **Statut** : Acceptée
- **Date** : 2026-12-22
- **Tickets** : HM-41

## Contexte

Un joueur, un entraîneur ou un bénévole liste les clubs où il est passé ; la fiche détaillée (HM-43) les affiche. Beaucoup de clubs ne sont pas sur la plateforme : le nom est du texte libre.

## Décision

- **Sous-ressource `/profiles/me/career`** (liste, ajout, remplacement, suppression). Le profil est celui de la session, comme `/profiles/me` : aucun identifiant de profil n'est lu.
- **Propriété portée par la requête SQL** : l'entrée est retrouvée par son identifiant **et** le compte connecté (jointure sur `profiles.user_id`). Une entrée d'un autre compte et une entrée inexistante donnent le même 404 : on ne révèle pas l'existence d'identifiants.
- **`PUT` complet** plutôt que `PATCH` : l'interface renvoie toujours l'entrée entière (nom et années).
- **Validation** : nom de 1 à 100 caractères sans caractère de contrôle ; années entières de 1950 à l'année en cours + 1 (une saison déjà signée) ; fin supérieure ou égale au début ; fin absente = club actuel. Les bornes de base (1950–2100) restent en contrainte de sécurité.
- **Plafond de 20 entrées**, vérifié dans une transaction qui verrouille la ligne du profil : deux ajouts simultanés ne dépassent pas la limite.
- **Tri** : club actuel d'abord, puis fin décroissante, puis début décroissant.

## Alternatives envisagées

- Les entrées dans `PATCH /profiles/me` : remplace toute la liste à chaque modification et complique la validation par entrée.
- `/profiles/:id/career` : un identifiant de profil dans l'URL invite à des contrôles de propriété oubliés.
- Un 403 pour l'entrée d'un autre compte : révèle qu'elle existe.
- Lien automatique vers la fiche d'un club présent sur la plateforme : hors périmètre, possible plus tard.

## Conséquences

- La fiche détaillée d'un profil (HM-43) lit les mêmes entrées, avec la même règle de tri.
- Aucune migration : la table et ses contraintes existent déjà.
