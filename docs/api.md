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

- `role` : `club`, `joueur`, `entraineur`, `benevole` ou `parent`. `admin` est refusé.
- `password` : 12 caractères minimum, 128 maximum.
- `user` : `{ id, email, role }`.

## Codes d'erreur

| Statut | Code                  | Cas                                             |
| ------ | --------------------- | ----------------------------------------------- |
| 400    | `VALIDATION_ERROR`    | Données invalides (`details` : liste par champ) |
| 401    | `INVALID_CREDENTIALS` | Email ou mot de passe incorrect                 |
| 401    | `UNAUTHENTICATED`     | Session absente, invalide ou expirée            |
| 403    | `FORBIDDEN`           | Rôle insuffisant                                |
| 409    | `EMAIL_ALREADY_USED`  | Email déjà inscrit (insensible à la casse)      |
