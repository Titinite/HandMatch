# ADR-0030 : Parcours d'inscription en deux étapes

- **Statut** : Acceptée
- **Date** : 2026-12-18
- **Tickets** : HM-38

## Contexte

L'inscription d'un profil majeur se fait en deux pages : l'identité et le compte, puis l'acceptation des CGU et de la politique de confidentialité (ADR-0029). Le serveur crée tout en une seule requête, donc les deux écrans doivent partager leur saisie.

## Décision

- **Brouillon dans un store Pinia**, en mémoire seulement : ni `localStorage`, ni `sessionStorage`, ni paramètres d'URL, car il contient le mot de passe. Un rechargement de l'étape 2 renvoie à l'étape 1.
- **Un seul appel** `POST /profiles/register` à la fin de l'étape 2, avec les deux acceptations explicites.
- **Erreur serveur sur un champ de l'étape 1** (email déjà utilisé, date refusée) : retour à l'étape 1 avec la saisie conservée et le message sous le champ.
- **Message d'âge dynamique** sous la date de naissance, dans une zone `role="status"`, calculé par le miroir frontend du module d'âge (ADR-0024). Le serveur reste la référence.
- **`/inscription`** ne sert plus qu'au compte parent ou tuteur, seul rôle accepté par `/auth/register`.

## Alternatives envisagées

- Une seule page avec les cases à cocher : contraire à la maquette, et noie l'information légale parmi les champs.
- Envoyer l'étape 1 au serveur avant l'étape 2 : créerait un compte sans acceptation.

## Conséquences

- La destination après inscription est temporaire (`/compte`) jusqu'à la page de bienvenue (HM-42).
- Le résumé des conditions et les liens vers les textes complets sont à brancher sur les pages légales (HM-140).
