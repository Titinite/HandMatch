# ADR-0032 : Formulaire de profil adaptatif

- **Statut** : Acceptée
- **Date** : 2026-12-20
- **Tickets** : HM-39

## Contexte

Joueurs, entraîneurs et bénévoles modifient leur profil depuis une même page (`/profil/modifier`). Les champs diffèrent selon le rôle (les postes ne concernent que les joueurs) et les champs propres aux entraîneurs et aux bénévoles arriveront avec HM-50. Le formulaire propose aussi des listes à choix multiples et un interrupteur de disponibilité.

## Décision

- **Une seule page, des sections conditionnelles** selon le rôle renvoyé par `GET /profiles/me`, plutôt qu'une page par rôle : HM-50 ajoute ses sections au même endroit.
- **Seuls les champs modifiés sont envoyés** (comme pour le profil du club), ce qui limite les écritures et évite d'écraser une valeur changée ailleurs.
- **Le profil renvoyé par le serveur fait foi** : après l'enregistrement, le formulaire est rempli à partir de la réponse (téléphone normalisé, valeurs nettoyées).
- **Âge en lecture seule** : le formulaire n'a ni champ ni valeur pour la date de naissance.
- **Composants de base** `BaseTextarea`, `BaseSwitch` (champ `role="switch"` natif, focus visible, mouvement réduit respecté) et `BaseCheckboxGroup` (`fieldset` et `legend`), réutilisables par les filtres de recherche.
- **Erreur de liste** : le serveur désigne l'élément fautif (« positions.0 ») ; la page l'affiche sous la liste concernée.

## Alternatives envisagées

- Une page par rôle : duplique les champs communs et double le travail de HM-50.
- Un `<select multiple>` pour les postes et niveaux : peu utilisable au clavier et sur mobile.

## Conséquences

- Les filtres de recherche (HM-44 et suivants) pourront réutiliser `BaseCheckboxGroup` et `BaseSwitch`.
- La page de démonstration du design system n'est pas encore à jour avec ces trois composants.
