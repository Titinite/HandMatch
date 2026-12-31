# ADR-0036 : Fiche d'un profil (vue club)

- **Statut** : Acceptée
- **Date** : 2026-12-31
- **Tickets** : HM-43

## Contexte

Un club vérifié consulte la fiche d'un joueur, entraîneur ou bénévole avant de le contacter. Ces données concernent des personnes : les règles d'accès et le contenu exposé sont fixés par le ticket et appliqués strictement.

## Décision

- **`GET /profiles/:slug`, authentifiée.** L'accès est décidé dans le service (plusieurs rôles ont des règles différentes), pas par un middleware de rôle unique.
- **Accès** : club vérifié et administrateur voient tout profil actif et majeur ; un joueur, entraîneur ou bénévole ne voit que son propre profil (aperçu de ce que voient les clubs) ; parents et visiteurs anonymes sont refusés ; un club en attente, refusé ou suspendu reçoit 403 `CLUB_NOT_VERIFIED`, comme pour les autres actions de club ([ADR-0018](0018-regles-d-acces-selon-le-statut-du-club.md)).
- **Pas de fuite d'existence** : un profil inconnu, désactivé, en attente de consentement, supprimé ou mineur renvoie le même 404. Un joueur, entraîneur ou bénévole qui demande le profil d'un autre reçoit le même 403 que ce profil existe ou non : la décision est prise avant toute distinction.
- **Mineurs non exposés** (404) : leur affichage restreint relève de l'epic Protection des mineurs.
- **Contenu en liste fermée** : prénom seul, âge et date de naissance (décision produit pour les majeurs), ville et distance, mobilité, postes, niveaux recherchés, disponibilité, à propos, photo, téléphone masqué (« 06 •• •• •• 42 ») et carrière sans identifiants. Le nom de famille, l'email et le téléphone complet ne sont **pas lus** par la requête SQL.
- **Distance calculée en SQL** (`haversine_km`) entre la commune du club qui consulte et celle du profil, arrondie au km ; aucune coordonnée ne sort ([ADR-0026](0026-distance-rayon-et-localisation-approximative.md)).
- **La règle « club vérifié »** est extraite du middleware vers un service (`club-access`) pour servir aussi à cette route.

## Alternatives envisagées

- Un middleware de rôle par cas d'usage : ne sait pas exprimer « propriétaire ou club vérifié ou administrateur ».
- Un 403 pour un profil mineur ou désactivé : révèle son existence.
- Renvoyer le nom de famille aux clubs vérifiés : contraire à la décision produit (prénom seul).

## Conséquences

- La liste des profils (HM-44) réutilisera les mêmes règles d'accès et de visibilité.
- Le contact (HM-47) affichera l'email et le téléphone complet après une action explicite, jamais dans cette réponse.
- Les champs propres aux entraîneurs et bénévoles (HM-50) s'ajouteront à `profile`.
