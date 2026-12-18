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

- `role` : `joueur`, `entraineur`, `benevole` ou `parent`. `club` passe par `/clubs/register` (un compte club doit avoir un club) et `admin` n'est jamais accepté.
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
