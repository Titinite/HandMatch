# ADR-0026 : Distance, rayon et localisation approximative

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-37

## Contexte

Les fiches affichent une distance (« Rouen, 12 km »), la recherche filtre par rayon et les profils mineurs ne doivent jamais révéler une position précise. Le référentiel de communes (ADR-0025) fournit les coordonnées.

## Décision

- **Haversine** (rayon terrestre moyen 6 371,0088 km), en SQL (`haversine_km`) pour les jointures de recherche et en TypeScript comme référence testée. Un test sur la vraie base vérifie que les deux donnent le même résultat.
- **Rayon en deux temps** : boîte englobante sur l'index `(latitude, longitude)`, puis distance exacte. Pas de PostGIS tant que la recherche reste rapide.
- **Distances arrondies au km** à la sortie du repository, **coordonnées jamais exposées** : ni l'autocomplétion ni les futures réponses de recherche ne les contiennent.
- **Autocomplétion publique** (`GET /communes?q=`) : 2 à 60 caractères, 10 résultats, limiteur global. Le référentiel est une donnée publique et les formulaires d'inscription en ont besoin avant la connexion.
- **Localisation approximative par maille** : le point est ramené au centre de sa maille de N km (10 par défaut, paramétrable). Déterministe (aucune moyenne possible en répétant les requêtes), sans secret serveur, impossible à inverser au-delà de la maille.

## Limites

- Le décalage n'a pas de minimum : un point proche du centre de sa maille bouge peu. La garantie est une précision d'au plus une maille, pas un éloignement minimal.
- La protection contre la triangulation (profils mineurs dans les résultats de recherche) est traitée dans les tickets de l'epic Protection des mineurs.

## Alternatives envisagées

- Décalage pseudo-aléatoire par profil : garantit un éloignement minimal, mais exige un secret serveur et reste inversable s'il fuit.
- PostGIS : puissant, mais une extension et un schéma de plus pour quelques dizaines de milliers de communes.
