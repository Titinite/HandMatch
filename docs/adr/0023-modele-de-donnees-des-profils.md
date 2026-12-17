# ADR-0023 : Modèle de données des profils

- **Statut** : Acceptée
- **Date** : 2026-12-17
- **Tickets** : HM-35

## Contexte

Les profils des joueurs, entraîneurs et bénévoles reposent sur le cahier des charges, les maquettes et la politique de confidentialité. Le schéma doit protéger l'intégrité des données avant que les fonctionnalités ne s'y appuient.

## Décision

- **Un profil par compte** (`profiles.user_id` unique), distinct de `users` : l'authentification et l'identité sportive évoluent séparément. Le rôle du compte (joueur, entraîneur, bénévole) est contrôlé à l'inscription.
- **Valeurs cadrées en `text` + `CHECK`** (statuts, postes, niveaux, documents), comme pour les rôles : plus simple à faire évoluer qu'un `ENUM`. Les niveaux recherchés réutilisent les codes des équipes de club ; un test garde la liste de la base et celle du code synchronisées.
- **Tables de liaison** pour les postes et les niveaux : un profil en a plusieurs, la clé primaire composée interdit les doublons.
- **Slug** : construit sur le prénom avec un suffixe, format imposé par la base ; le nom de famille n'apparaît jamais dans une URL.
- **Commune** : `commune_id` sans clé étrangère tant que le référentiel n'existe pas (HM-37), qui ajoutera la contrainte.
- **Acceptations légales** : une ligne par document et par version, supprimée avec le compte (minimisation des données).
- **Tests de schéma sur une vraie base** : ignorés sans `TEST_DATABASE_URL`, exécutés en CI, annulés par transaction.

## Alternatives envisagées

- Fusionner profil et compte : mélange authentification, identité sportive et règles propres au club.
- Table de référence `levels` : une jointure de plus pour une liste stable et déjà définie dans le code.

## Conséquences

- La date de naissance et le nom de famille sont stockés : leur affichage est régi par l'epic Protection des mineurs et par la politique de confidentialité.
- Les champs spécifiques aux entraîneurs et aux bénévoles (HM-50) et le consentement parental (HM-51) ajouteront leurs propres tables.
