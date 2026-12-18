# ADR-0028 : Champ de sélection de commune

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-37

## Contexte

Les clubs (et bientôt les profils) choisissent une commune du référentiel (ADR-0025, ADR-0027) au lieu de saisir une ville libre. Le champ sert dans des formulaires d'inscription, sans connexion préalable, et doit rester utilisable au clavier et avec un lecteur d'écran.

## Décision

- **`CommuneField`** est un combobox ARIA (`role="combobox"`, liste `role="listbox"`, option active suivie par `aria-activedescendant`), piloté au clavier (flèches, Entrée, Échap) et annoncé par une zone `role="status"`.
- **Choix obligatoire dans la liste** : modifier le texte annule la sélection. La valeur du champ est une commune (`{ id, label }`), jamais un texte libre ; le serveur reçoit `communeId` et déduit la ville.
- **Appel différé (250 ms), 2 caractères minimum** et annulation de la requête précédente (`AbortController`) : peu de requêtes, jamais de réponse périmée affichée.
- **Pas de bibliothèque d'autocomplétion** : le composant fait une centaine de lignes et reprend les composants et les tokens du projet.

## Alternatives envisagées

- `<datalist>` natif : aucun contrôle sur le rendu, l'annonce ni la sélection, et rien n'empêche de valider un texte libre.
- Bibliothèque de combobox : dépendance de plus pour un seul champ.

## Conséquences

- Les formulaires d'inscription et de profil des joueurs, entraîneurs et bénévoles réutiliseront le composant.
- Un club créé avant le référentiel n'a pas de commune : le formulaire de profil lui demande d'en choisir une.
