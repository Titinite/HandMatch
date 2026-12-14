# Administration

## Créer un compte administrateur

Le rôle `admin` ne s'obtient jamais à l'inscription. En développement, le seed crée `admin@handmatch.test` (voir le README). Ailleurs, depuis le conteneur backend (le terminal doit être interactif) :

```bash
docker compose exec backend npm run admin:create -- admin@exemple.fr
```

La commande demande le mot de passe (12 caractères minimum, saisie masquée) et sa confirmation. En production, elle demande en plus une confirmation explicite. Sans argument, elle demande aussi l'adresse email.

## Vérification des clubs

Chaque club inscrit est `en_attente` jusqu'à ce qu'un administrateur recoupe son numéro FFHB avec l'annuaire de la fédération ([ADR-0010](adr/0010-verification-ffhb-manuelle.md)), avec une cible de 48 heures.

| Décision | Depuis                 | Effet                                                      |
| -------- | ---------------------- | ---------------------------------------------------------- |
| Valider  | `en_attente`, `refuse` | Statut `verifie` : le club devient visible et peut publier |
| Refuser  | `en_attente`           | Statut `refuse`, motif **obligatoire** montré au club      |

Les autres transitions sont refusées (409 `DECISION_NOT_ALLOWED`). Chaque décision est enregistrée dans `club_verification_events` : administrateur, date, statut précédent, décision, motif. Une demande est signalée « proche » à partir de 36 heures et « en retard » à partir de 48 heures (champ `urgency` de la liste). Voir [ADR-0020](adr/0020-verification-manuelle-des-clubs.md).

### Interface

Le lien « Administration » de l'en-tête n'apparaît que pour le rôle `admin`.

- `/admin/clubs` : compteurs par statut, onglets « En attente » et « Refusés », tableau du plus ancien au plus récent avec l'âge de la demande et son échéance.
- `/admin/clubs/:id` : fiche déclarative, lien vers l'annuaire de la FFHB (nouvel onglet), historique des décisions et formulaire de décision.

Les règles de décision de l'interface (`availableDecisions`) reflètent celles du backend ; le serveur reste l'autorité (409 sinon).
