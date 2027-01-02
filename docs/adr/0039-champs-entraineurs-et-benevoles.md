# ADR-0039 : Champs des entraîneurs et des bénévoles

- **Statut** : Acceptée
- **Date** : 2027-01-03
- **Tickets** : HM-50

## Contexte

Le profil est pensé pour un joueur (postes, mobilité). Les entraîneurs et bénévoles (arbitres, dirigeants, soigneurs...) doivent décrire leurs fonctions, qualifications, catégories encadrées et disponibilités, et la recherche de profils (HM-97) devra filtrer dessus.

## Décision

- **Une table de liaison par liste** (`profile_functions`, `profile_age_categories`, `profile_availability_slots`), comme `profile_positions` : CHECK sur les codes, clé primaire `(profile_id, code)`, index sur le code pour les filtres à venir. Les listes vivent en TypeScript dans `domain/profile-staff.ts`, un test en base vérifie qu'elles correspondent aux contraintes.
- **Qualifications** dans `profile_qualifications` (intitulé de 100 caractères, année facultative). Elles suivent `PATCH /profiles/me` et remplacent la liste existante, avec un plafond de 10 : la liste est courte, contrairement à la carrière ([ADR-0035](0035-historique-de-carriere.md)) qui a sa sous-ressource.
- **Fonction « autre »** : le libellé libre est une colonne de `profiles` (`other_function_label`). L'API l'exige avec `autre`, le refuse sans `autre` et l'efface si `autre` est retiré ; la base ne vérifie que sa longueur, car un CHECK ne peut pas lire une autre table.
- **Selon le rôle** : un joueur ne peut pas renseigner ces champs (400 sur le champ, il peut seulement les vider), comme pour les postes.
- **Complétion** : `domain/profile-completion.ts` calcule un pourcentage et la liste des champs manquants selon le rôle, renvoyés par `GET /profiles/me` (`completion`). Tous : téléphone, ville, présentation, niveaux. Joueur : + postes. Entraîneur : + fonctions, catégories, créneaux, qualifications. Bénévole : comme l'entraîneur sans les qualifications. Les libellés sont côté interface.
- **Fiche** (`GET /profiles/:slug`) : les cinq champs sont exposés avec les mêmes règles d'accès que le reste de la fiche (clubs vérifiés, administrateurs, propriétaire). Ils ne figurent pas dans la liste.

## Alternatives envisagées

- Colonnes `text[]` sur `profiles` : moins de tables, mais des CHECK sur tableaux et des filtres plus lourds.
- Sous-ressource `/profiles/me/qualifications` : plus de code (contrôleur, service, dépôt) pour une liste de 10 entrées.
- Libellé dans la table des fonctions : une ligne « autre » porterait une colonne inutilisée pour toutes les autres.
- Compléter ce ticket sans indicateur de complétion : l'indicateur n'existait pas, le créer ici évite de revenir sur le même formulaire.

## Conséquences

- Les diplômes sont déclaratifs : aucune vérification (hors périmètre).
- La question du contrôle d'honorabilité des encadrants de mineurs reste à soumettre au juriste ; aucun rappel n'est affiché pour l'instant.
- La PR suivante ajoute le formulaire adapté au rôle, l'affichage sur la fiche et l'indicateur de complétion.
