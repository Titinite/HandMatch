# API

Préfixe : `/api/v1`. Toutes les erreurs ont le format `{ code, message, details }`.

## Authentification

La session est portée par le cookie `handmatch_session` (`httpOnly`), posé à l'inscription et à la connexion. Voir [ADR-0013](adr/0013-authentification-par-jwt-en-cookie.md).

| Méthode | Route            | Corps                       | Réponse                             |
| ------- | ---------------- | --------------------------- | ----------------------------------- |
| POST    | `/auth/register` | `{ email, password, role }` | 201 `{ user }` + cookie             |
| POST    | `/auth/login`    | `{ email, password }`       | 200 `{ user }` + cookie             |
| POST    | `/auth/logout`   | aucun                       | 204, cookie supprimé                |
| GET     | `/auth/me`       | aucun                       | 200 `{ user }`, ou 401 sans session |

- `role` : `parent` uniquement. `joueur`, `entraineur` et `benevole` passent par `/profiles/register` (âge, CGU et profil créés ensemble), `club` par `/clubs/register`, et `admin` n'est jamais accepté.
- `password` : 12 caractères minimum, 128 maximum.
- `user` : `{ id, email, role }`.

## Clubs

| Méthode | Route             | Corps                                                     | Réponse                                |
| ------- | ----------------- | --------------------------------------------------------- | -------------------------------------- |
| GET     | `/clubs/me`       | aucun                                                     | 200 `{ club }`, réservé au rôle `club` |
| POST    | `/clubs/register` | `{ name, communeId, ffhbNumber, teams, email, password }` | 201 `{ user, club }` + cookie          |

- `GET /clubs/me` : `club` = `{ id, name, city, communeId, ffhbNumber, contactEmail, foundedOn, verificationStatus, verificationNote, teams }`. `verificationNote` n'est renseigné que pour `refuse` et `suspendu`.
- `PATCH /clubs/me` (rôle `club`) : corps `{ name?, communeId?, ffhbNumber?, foundedOn?, contactEmail? }`, au moins un champ ; 200 `{ club }`. `foundedOn` : `AAAA-MM-JJ`, pas dans le futur, `null` pour l'effacer. **Changer `ffhbNumber` remet le club en `en_attente`** (hors des listes publiques) et une entrée est ajoutée au journal ([ADR-0021](adr/0021-modification-du-profil-du-club.md)). Un club suspendu reçoit 403 `CLUB_SUSPENDED`. L'email de contact n'est pas l'email de connexion.
- `communeId` : identifiant renvoyé par `GET /communes`. La ville (`city`) est déduite de la commune choisie, jamais saisie ; une `city` envoyée par le client est ignorée. Commune inconnue : 400 `VALIDATION_ERROR` sur le champ `communeId`. `communeId` vaut `null` pour un club créé avant le référentiel ([ADR-0027](adr/0027-rattachement-aux-communes.md)).
- Les actions réservées aux clubs vérifiés répondent 403 `CLUB_NOT_VERIFIED` (`details.verificationStatus`) tant que le statut n'est pas `verifie`. Règles : [ADR-0018](adr/0018-regles-d-acces-selon-le-statut-du-club.md).

- Crée dans une seule transaction le compte (rôle `club`, imposé par le serveur) et le club au statut `en_attente`. Si une étape échoue, rien n'est enregistré.
- `ffhbNumber` : 7 chiffres (à confirmer avec l'annuaire fédéral). Le numéro est vérifié manuellement ensuite ([ADR-0010](adr/0010-verification-ffhb-manuelle.md)).
- `teams` : au moins une équipe `{ level, gender }`, sans doublon. `level` : `nationale_1`, `nationale_2`, `nationale_3`, `prenationale`, `regionale_1`, `regionale_2`, `departementale`, `u18`, `u15`, `u13`, `u11` ou `loisir`. `gender` : `masculin`, `feminin` ou `mixte`. Le nom est déduit (« Régionale 1 féminine » ; une équipe mixte porte le nom du niveau seul).
- `email` sert à la fois de compte et de contact du club.
- `club` : `{ id, name, city, verificationStatus, teams: [{ id, name, level, gender }] }`.

### Liste des clubs

| Méthode | Route    | Réponse                     |
| ------- | -------- | --------------------------- |
| GET     | `/clubs` | 200 `{ clubs, pagination }` |

Route publique ([ADR-0034](adr/0034-liste-publique-des-clubs.md)). Seuls les clubs vérifiés apparaissent, triés par nom (sans tenir compte des accents ni de la casse).

- Paramètres : `page` (défaut 1, de 1 à 1000), `pageSize` (défaut 12, **50 au maximum** : au-delà, 400 `VALIDATION_ERROR`), `name` (le nom contient la saisie) et `city` (la ville commence par la saisie). Les deux recherches ignorent la casse, les accents et la ponctuation ; une saisie sans lettre ni chiffre ne filtre pas.
- `clubs` : `[{ slug, name, city, logoUrl, levels }]`. `levels` : niveaux distincts des équipes, du plus haut au plus bas. `logoUrl` vaut `null` tant que le téléversement n'existe pas.
- `pagination` : `{ page, pageSize, total, totalPages }`. Une page au-delà de la dernière renvoie 200 avec `clubs: []`.

### Fiche publique d'un club

| Méthode | Route          | Réponse        |
| ------- | -------------- | -------------- |
| GET     | `/clubs/:slug` | 200 `{ club }` |

Route publique ([ADR-0033](adr/0033-fiche-publique-d-un-club.md)). Seul un club vérifié a une fiche : un club en attente, refusé, suspendu, supprimé ou inconnu renvoie le même 404 `CLUB_NOT_FOUND`.

- `club` = `{ slug, name, city, region, foundedOn, ffhbNumber, logoUrl, teams, stats }`. `teams` : `[{ name, level, gender }]`. `stats` : `{ teamCount, levelCount, yearsOfExistence, activeOffers, members }` (offres et membres valent 0 tant que ces fonctionnalités ne sont pas livrées).
- `region` est déduite du code INSEE de la commune (`null` pour un club sans commune). `logoUrl` vaut `null` tant que le téléversement n'existe pas.
- Le slug est fixé à l'inscription du club et ne change pas si le club est renommé.

## Profils

| Méthode | Route                | Corps                                                                                               | Réponse                          |
| ------- | -------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------- |
| POST    | `/profiles/register` | `{ firstName, lastName, dateOfBirth, gender, role, email, password, acceptedCgu, acceptedPrivacy }` | 201 `{ user, profile }` + cookie |

- `role` : `joueur`, `entraineur` ou `benevole`. `dateOfBirth` : `AAAA-MM-JJ`, dans le passé, 100 ans au plus. `acceptedCgu` et `acceptedPrivacy` doivent valoir exactement `true`.
- `gender` : `masculin`, `feminin` ou `non_precise`, **obligatoire** (400 `VALIDATION_ERROR` sur le champ `gender` s''il manque ou s''il est inconnu). « Mixte » n''existe que pour les équipes ([ADR-0038](adr/0038-genre-des-profils.md)).
- Le compte, le profil (statut `actif`) et les deux acceptations légales sont créés dans une seule transaction ([ADR-0029](adr/0029-inscription-des-profils-majeurs.md)). La version acceptée est celle du serveur, jamais celle du client.
- Un mineur (moins de 18 ans) est refusé : 400 `VALIDATION_ERROR` sur le champ `dateOfBirth`, aucun compte créé. Email déjà utilisé : 409 `EMAIL_ALREADY_USED`.
- `profile` = `{ id, slug, firstName, status }`. Le slug (« karim-4f2a9c ») ne contient jamais le nom de famille. Les champs `status`, `slug` et `id` envoyés par le client sont ignorés.
- Limité comme les autres inscriptions (5 par heure et par IP).

### Son propre profil

Réservé aux rôles `joueur`, `entraineur` et `benevole` ([ADR-0031](adr/0031-modification-de-son-profil.md)).

| Méthode | Route          | Corps                                                                                                                                                                                                                                      | Réponse           |
| ------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| GET     | `/profiles/me` | -                                                                                                                                                                                                                                          | 200 `{ profile }` |
| PATCH   | `/profiles/me` | un ou plusieurs de : `firstName`, `lastName`, `gender`, `phone`, `communeId`, `mobilityKm`, `positions`, `soughtLevels`, `about`, `isAvailable`, `functions`, `otherFunctionLabel`, `ageCategories`, `availabilitySlots`, `qualifications` | 200 `{ profile }` |

- Le profil est toujours celui de la session : aucun identifiant n'est accepté. `id`, `userId`, `slug`, `status`, `role`, `dateOfBirth` et `age` envoyés sont ignorés. Un corps sans champ modifiable est refusé (400).
- `phone` : mobile français (06 ou 07, avec ou sans espaces, `+33` accepté), renvoyé au format `+33612345678` ; `""` ou `null` l'efface.
- `communeId` : identifiant d'une commune du référentiel (voir `/communes`) ; `city` en est la lecture seule.
- `mobilityKm` : entier de 0 à 200. `about` : 2000 caractères au plus, vide devient `null`.
- `positions` (`gardien`, `ailier_gauche`, `ailier_droit`, `arriere_gauche`, `arriere_droit`, `demi_centre`, `pivot`) : joueurs uniquement, 400 sur `positions` pour les autres rôles. `soughtLevels` : niveaux de club (voir `GET /clubs/levels`). Les deux listes envoyées remplacent les existantes.
- Champs des entraîneurs et bénévoles (400 sur le champ pour un joueur, qui peut seulement les vider) : `functions` (`entraineur_principal`, `entraineur_adjoint`, `entraineur_gardiens`, `preparateur_physique`, `arbitre`, `dirigeant`, `table_de_marque`, `soigneur`, `accompagnateur`, `autre`), `ageCategories` (`baby_hand`, `u9`, `u11`, `u13`, `u15`, `u18`, `seniors`), `availabilitySlots` (`soirs_semaine`, `mercredi`, `weekend`), `qualifications` (`[{ title, year }]`, 10 au maximum, titre de 100 caractères, année facultative de 1950 à l'année en cours). Chaque liste envoyée remplace la liste existante. `otherFunctionLabel` (60 caractères) est obligatoire avec la fonction `autre`, refusé sans elle, et effacé quand `autre` est retiré.
- `profile` = `{ id, slug, firstName, lastName, gender, age, role, status, phone, communeId, city, mobilityKm, positions, soughtLevels, functions, otherFunctionLabel, ageCategories, availabilitySlots, qualifications, about, isAvailable, completion }`. `completion` = `{ percent, missing }` : pourcentage de champs attendus renseignés pour le rôle, et codes des champs manquants. L'âge est calculé ; la date de naissance n'est jamais renvoyée ni modifiable.
- 404 `PROFILE_NOT_FOUND` si le compte n'a pas de profil.

### Sa carrière

Même réservation que le profil (rôles `joueur`, `entraineur`, `benevole`) : l'entrée est toujours celle du compte de la session ([ADR-0035](adr/0035-historique-de-carriere.md)).

| Méthode | Route                     | Corps                               | Réponse           |
| ------- | ------------------------- | ----------------------------------- | ----------------- |
| GET     | `/profiles/me/career`     | -                                   | 200 `{ entries }` |
| POST    | `/profiles/me/career`     | `{ clubName, startYear, endYear? }` | 201 `{ entry }`   |
| PUT     | `/profiles/me/career/:id` | `{ clubName, startYear, endYear? }` | 200 `{ entry }`   |
| DELETE  | `/profiles/me/career/:id` | -                                   | 204               |

- `entry` = `{ id, clubName, startYear, endYear }`. `endYear` vaut `null` pour le club actuel (champ absent ou `null` à l'envoi). Le tri va du club actuel au plus ancien.
- `clubName` : texte libre de 1 à 100 caractères, sans caractère de contrôle. Années entières de 1950 à l'année en cours + 1 ; `endYear` supérieur ou égal à `startYear`.
- 20 entrées au plus par profil : 409 `CAREER_LIMIT_REACHED` au-delà.
- Une entrée inconnue ou appartenant à un autre compte renvoie le même 404 `CAREER_ENTRY_NOT_FOUND`. 404 `PROFILE_NOT_FOUND` si le compte n'a pas de profil.

### Fiche d'un profil (vue club)

| Méthode | Route             | Réponse           |
| ------- | ----------------- | ----------------- |
| GET     | `/profiles/:slug` | 200 `{ profile }` |

Réservée aux comptes connectés ([ADR-0036](adr/0036-fiche-d-un-profil-vue-club.md)) :

| Qui consulte                        | Résultat                                                              |
| ----------------------------------- | --------------------------------------------------------------------- |
| Visiteur anonyme                    | 401                                                                   |
| Club vérifié, administrateur        | 200 pour un profil actif et majeur                                    |
| Club en attente, refusé ou suspendu | 403 `CLUB_NOT_VERIFIED` (`details.verificationStatus`)                |
| Joueur, entraîneur, bénévole        | 200 pour **son propre** profil, 403 pour tout autre (existant ou non) |
| Parent                              | 403                                                                   |

- Profil inexistant, désactivé, en attente de consentement, supprimé ou **mineur** : même 404 `PROFILE_NOT_FOUND`.
- `profile` = `{ slug, firstName, role, gender, age, dateOfBirth, city, distanceKm, mobilityKm, positions, soughtLevels, functions, otherFunctionLabel, ageCategories, availabilitySlots, qualifications, isAvailable, about, photoUrl, phoneMasked, career }`. `career` : `[{ clubName, startYear, endYear }]`, du plus récent au plus ancien.
- `distanceKm` : distance entre la commune du club qui consulte et celle du profil, arrondie au km ; `null` pour un administrateur, un propriétaire ou si une commune manque. `phoneMasked` : « 06 •• •• •• 42 ». `photoUrl` vaut `null` tant que le téléversement n'existe pas.
- Jamais renvoyés : nom de famille, email, téléphone complet, identifiants internes, coordonnées.

### Liste des profils (vue club)

| Méthode | Route       | Réponse                        |
| ------- | ----------- | ------------------------------ |
| GET     | `/profiles` | 200 `{ profiles, pagination }` |

Mêmes règles d'accès que la fiche, sans le cas du propriétaire ([ADR-0037](adr/0037-liste-des-profils-vue-club.md)) : 401 sans session ; 403 `CLUB_NOT_VERIFIED` pour un club en attente, refusé ou suspendu ; 403 `FORBIDDEN` pour un joueur, entraîneur, bénévole ou parent ; 200 pour un club vérifié et un administrateur.

- Seuls les profils **actifs et majeurs** apparaissent. Tri : disponibles d'abord, puis les plus récents.
- Paramètres : `page` (défaut 1, de 1 à 1000), `pageSize` (défaut 12, **50 au maximum** : au-delà, 400 `VALIDATION_ERROR`), `role` (`joueur`, `entraineur` ou `benevole`) et `available=true` (disponibles uniquement ; toute autre valeur donne 400).
- `profiles` : `[{ slug, firstName, role, age, positions, city, distanceKm, soughtLevels, isAvailable, photoUrl }]`. `positions` et `soughtLevels` : du plus haut au plus bas niveau pour ces derniers. `distanceKm` : depuis la commune du club qui consulte, arrondie au km (`null` pour un administrateur ou sans commune). `photoUrl` vaut `null` tant que le téléversement n'existe pas.
- `pagination` : `{ page, pageSize, total, totalPages }`. Une page au-delà de la dernière renvoie 200 avec `profiles: []`.
- Jamais renvoyés : nom de famille, date de naissance, email, téléphone, identifiants internes, coordonnées. La fiche (`/profiles/:slug`) donne le détail.

## Communes

| Méthode | Route          | Réponse            |
| ------- | -------------- | ------------------ |
| GET     | `/communes?q=` | 200 `{ communes }` |

- Public : les formulaires d'inscription l'utilisent avant toute connexion. `q` : 2 à 60 caractères.
- Une saisie numérique cherche par début de code postal (`76000`, `760`), sinon par début de nom, sans tenir compte de la casse ni des accents (`roue` trouve Rouen).
- 10 résultats maximum, les communes les plus peuplées d'abord. `communes[]` : `{ id, name, postalCode, label }`, `label` valant « Bordeaux (33000) ». Les coordonnées ne sont jamais renvoyées ([ADR-0026](adr/0026-distance-rayon-et-localisation-approximative.md)).

## Administration des clubs

Réservée au rôle `admin` (401 sans session, 403 pour un autre rôle). Détail : [`administration.md`](administration.md).

| Méthode | Route                       | Corps                  | Réponse                                        |
| ------- | --------------------------- | ---------------------- | ---------------------------------------------- |
| GET     | `/admin/clubs`              | `?status=` (optionnel) | 200 `{ clubs }`, du plus ancien au plus récent |
| GET     | `/admin/clubs/stats`        | aucun                  | 200 `{ counts }` par statut                    |
| GET     | `/admin/clubs/:id`          | aucun                  | 200 `{ club }` avec le journal des décisions   |
| POST    | `/admin/clubs/:id/decision` | `{ decision, note? }`  | 200 `{ club }`                                 |

- `status` : `en_attente` (défaut) ou `refuse`. Chaque club a un champ `urgency` : `ok`, `soon` (36 h) ou `overdue` (48 h).
- `decision` : `verifie` ou `refuse`. Le `note` (motif) est **obligatoire** pour un refus.

## Codes d'erreur

| Statut | Code                   | Cas                                              |
| ------ | ---------------------- | ------------------------------------------------ |
| 400    | `VALIDATION_ERROR`     | Données invalides (`details` : liste par champ)  |
| 400    | `INVALID_JSON`         | Corps de requête qui n'est pas du JSON valide    |
| 401    | `INVALID_CREDENTIALS`  | Email ou mot de passe incorrect                  |
| 401    | `UNAUTHENTICATED`      | Session absente, invalide ou expirée             |
| 403    | `FORBIDDEN`            | Rôle insuffisant                                 |
| 403    | `CLUB_NOT_VERIFIED`    | Action réservée aux clubs vérifiés               |
| 403    | `CLUB_SUSPENDED`       | Profil non modifiable : club suspendu            |
| 403    | `CROSS_SITE_REQUEST`   | Requête modifiante provenant d'un autre site     |
| 404    | `CLUB_NOT_FOUND`       | Aucun club associé au compte                     |
| 404    | `PROFILE_NOT_FOUND`    | Aucun profil associé au compte                   |
| 409    | `EMAIL_ALREADY_USED`   | Email déjà inscrit (insensible à la casse)       |
| 409    | `FFHB_ALREADY_USED`    | Numéro FFHB déjà associé à un club (sans détail) |
| 409    | `DECISION_NOT_ALLOWED` | Transition de statut impossible                  |
| 409    | `CLUB_STATUS_CHANGED`  | Le statut a changé pendant la décision           |
| 413    | `PAYLOAD_TOO_LARGE`    | Corps de plus de 100 ko                          |
| 429    | `TOO_MANY_REQUESTS`    | Limite de débit dépassée (en-tête `Retry-After`) |

## Limites de débit

| Portée                                          | Limite                                            |
| ----------------------------------------------- | ------------------------------------------------- |
| Toute l'API (hors santé)                        | 300 requêtes par 15 minutes et par IP             |
| `POST /auth/login`                              | 10 échecs par 15 minutes et par IP                |
| `POST /auth/register` et `POST /clubs/register` | 5 requêtes par heure et par IP (compteur partagé) |
