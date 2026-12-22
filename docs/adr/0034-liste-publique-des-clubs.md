# ADR-0034 : Liste publique des clubs

- **Statut** : Acceptée
- **Date** : 2026-12-22
- **Tickets** : HM-25

## Contexte

Un joueur ou un entraîneur parcourt les clubs inscrits pour ouvrir leur fiche. La liste suit les mêmes règles de visibilité que la fiche ([ADR-0033](0033-fiche-publique-d-un-club.md)) et doit supporter une recherche par nom et par ville tolérante aux accents et à la casse.

## Décision

- **`GET /clubs`, publique**, limitée aux clubs `verifie` non supprimés, triée par nom puis par identifiant (ordre stable d'une page à l'autre).
- **Pagination par `page` et `pageSize`**, taille par défaut 12, **plafonnée à 50 et refusée au-delà** (400) plutôt que tronquée en silence : le client ne contourne pas la limite et voit l'erreur. La réponse porte le total pour que l'interface calcule les pages.
- **Recherche insensible aux accents via l'extension PostgreSQL `unaccent`**, activée par migration. L'expression SQL reproduit `normalizeSearchText` (minuscules, sans accents, ponctuation en espaces) ; la saisie est normalisée côté application avec la même fonction. Les saisies n'ont plus que `a-z`, `0-9` et des espaces : aucun caractère spécial de `LIKE`, et les valeurs passent toujours en paramètres.
- **Nom par inclusion, ville par préfixe** : on retrouve « Garonne » dans « Handball Club Garonne », et une ville se filtre dès les premières lettres.
- **Carte de liste** : `slug`, `name`, `city`, `logoUrl` (`null` pour l'instant) et `levels`, rien d'interne.

## Alternatives envisagées

- Colonnes `search_name` et `search_city` sur `clubs` (comme les communes) : à tenir à jour à chaque renommage, inscription et seed, avec un risque de désynchronisation.
- Tronquer silencieusement `pageSize` : le client croit recevoir plus de résultats qu'il n'en reçoit.
- Pagination par curseur : inutile à l'échelle de la bêta, et l'interface veut un total et des numéros de page.
- Filtre de ville par égalité : une saisie partielle ne donnerait rien.

## Conséquences

- Les environnements doivent proposer `unaccent` (livré avec PostgreSQL dans les modules `contrib`, présent dans l'image Docker). Un hébergeur qui ne le permettrait pas obligerait à passer aux colonnes de recherche.
- Le tri et les filtres calculent la normalisation à chaque requête, sans index : suffisant pour quelques dizaines de clubs. Un index sur l'expression ou une colonne dédiée restent possibles si le volume grandit.
- La recherche avancée (niveau, distance, offres) est reprise par HM-99.
