# ADR-0037 : Liste des profils (vue club)

- **Statut** : Acceptée
- **Date** : 2027-01-01
- **Tickets** : HM-44

## Contexte

Un club vérifié parcourt les joueurs, entraîneurs et bénévoles inscrits pour repérer des candidats sans attendre de candidature. Cette liste expose des données de personnes : elle applique les mêmes règles que la fiche ([ADR-0036](0036-fiche-d-un-profil-vue-club.md)).

## Décision

- **`GET /profiles`, authentifiée, réservée aux clubs vérifiés et aux administrateurs.** L'accès est décidé dans le service, avec la règle « club vérifié » partagée (`club-access`). Un compte à profil n'a pas de liste : 403.
- **Mêmes profils que la fiche** : `actif` et majeur. L'âge se calcule en SQL à partir de la date du jour à Paris passée en paramètre (18 ans révolus), ce qui reste cohérent avec le calcul de l'âge côté application.
- **Prénom seul sur les cartes**, malgré « initiale du nom » dans le ticket : la décision produit de la fiche (jamais de nom de famille) s'applique à toute l'API. Pas de date de naissance non plus : l'âge suffit en liste.
- **Tri** : disponibles d'abord, puis les plus récents, puis l'identifiant pour un ordre stable d'une page à l'autre.
- **Pagination bornée côté serveur** (50 au maximum), comme la liste des clubs ([ADR-0034](0034-liste-publique-des-clubs.md)) ; au-delà, 400 plutôt qu'un plafonnement silencieux.
- **Filtres limités** au type de profil et à la disponibilité ; les filtres avancés et la recherche textuelle relèvent de l'epic Recherche avancée.
- **Distance calculée en SQL** depuis la commune du club qui consulte, arrondie au km ([ADR-0026](0026-distance-rayon-et-localisation-approximative.md)).

## Alternatives envisagées

- Renvoyer l'initiale du nom : contraire à la décision de la fiche, et un nom partiel aide à identifier une personne.
- Plafonner silencieusement `pageSize` : cache l'erreur au client.
- Pagination par curseur : inutile pour quelques centaines de profils en bêta ; le décalage suffit.

## Conséquences

- La recherche avancée (HM-97) étendra cette route avec des filtres.
- L'affichage restreint des mineurs (HM-56) devra décider s'ils apparaissent dans cette liste.
- Un index sur `(status, is_available, created_at)` sera à envisager si le volume de profils grandit.
