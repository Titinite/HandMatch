# ADR-0029 : Inscription des profils majeurs

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-38

## Contexte

Un joueur, un entraîneur ou un bénévole majeur s'inscrit avec son identité, sa date de naissance et son acceptation des CGU et de la politique de confidentialité, et obtient un profil actif immédiatement. Aucun compte actif ne doit exister sans acceptation enregistrée, et aucun mineur ne doit pouvoir créer de profil sans mécanisme de protection.

## Décision

- **Endpoint dédié `POST /profiles/register`** : crée le compte, le profil (statut `actif`) et les acceptations légales dans **une seule transaction**. En cas d'échec, rien n'est enregistré.
- **`/auth/register` ne crée plus les rôles à profil** : il reste réservé au rôle `parent`. Sinon, un compte joueur, entraîneur ou bénévole pourrait exister sans profil ni CGU.
- **Mineurs refusés** (moins de 18 ans), avec une erreur sur le champ `dateOfBirth`, tant que le parcours de consentement parental n'est pas livré. L'âge vient du module de l'ADR-0024, calculé à la lecture.
- **Acceptations** : deux booleans qui doivent valoir exactement `true`. La version enregistrée est celle du serveur (`CURRENT_LEGAL_VERSIONS`), alignée sur les textes en vigueur, jamais celle envoyée par le client.
- **Slug** : prénom normalisé et suffixe aléatoire de 6 caractères hexadécimaux, jamais le nom de famille. En cas de collision, trois tentatives.
- **Réponse minimale** : `{ id, slug, firstName, status }`. Le nom de famille et la date de naissance ne sortent pas.
- **Champs décidés par le serveur** (statut, slug, identifiant, versions) : ignorés s'ils sont envoyés.

## Alternatives envisagées

- Garder `/auth/register` pour tous les rôles et compléter le profil ensuite : permet des comptes sans CGU ni identité.
- Faire choisir la version des CGU au client : permettrait d'enregistrer une version qui n'a pas été affichée.

## Conséquences

- La date de naissance ne doit jamais être modifiable par l'utilisateur : la modification du profil (HM-39) ne l'expose pas.
- Les versions des CGU et de la politique de confidentialité sont à mettre à jour avec la publication des textes (HM-140). La réacceptation lors d'une nouvelle version reste hors périmètre.
- Le formulaire d'inscription général du frontend doit passer par ce parcours pour les trois rôles à profil (PR 2 du ticket).
