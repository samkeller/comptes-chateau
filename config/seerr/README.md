# Configuration Seerr

Ce dossier contient la configuration du webhook Seerr et les scripts d'import.

## Setup webhook (une seule fois)

1. Ouvrir Seerr → **Settings** → **Notifications** → **Webhook**
2. **Enabled** : cocher
3. **Webhook URL** : `https://<domaine-railway>/api/seerr/webhook`
4. **Authorization Header** : `Bearer <token>`, avec le mot `Bearer` et une espace (le token est la valeur de `SEERR_WEBHOOK_SECRET` sur Railway)
5. **JSON Payload** : copier le contenu de `webhook-payload.json`
6. **Notification Types** : cocher au minimum :
   - Request Automatically Approved
   - Request Available
   - Request Processing Failed
7. **Save** puis **Test** pour vérifier la connexion

## Variables d'environnement (Railway)

| Variable | Description |
|---|---|
| `SEERR_WEBHOOK_SECRET` | Token Bearer pour les webhooks et l'API progress |
| `VAPID_PUBLIC_KEY` | Clé publique VAPID (push notifications) |
| `VAPID_PRIVATE_KEY` | Clé privée VAPID |
| `VAPID_SUBJECT` | Contact VAPID (ex. `mailto:contact@example.com`) |

Générer les clés VAPID : `npx web-push generate-vapid-keys`

## Import initial (bootstrap)

Pour importer les requêtes existantes de Seerr, lancer depuis le homelab :

```bash
SEERR_URL=http://localhost:5055 \
SEERR_API_KEY=<clé-api-seerr> \
APP_URL=https://<domaine-railway> \
WEBHOOK_SECRET=<SEERR_WEBHOOK_SECRET> \
node bootstrap.mjs
```

Le script interroge l'API Seerr locale, mappe les requêtes et les envoie à `POST /api/seerr/bootstrap`. Les doublons (même tmdbId + mediaType) sont ignorés.

## Contrat d'interface — Agent homelab

L'agent homelab (repo séparé, tourne sur le homelab) pousse la progression des téléchargements vers Railway. Authentification identique : `Bearer <SEERR_WEBHOOK_SECRET>`.

### `POST /api/seerr/progress`

```json
{
  "items": [
    {
      "tmdbId": 157336,
      "mediaType": "movie",
      "downloadedBytes": 1073741824,
      "totalBytes": 2147483648,
      "estimatedTimeLeft": "00:12:34"
    }
  ]
}
```

| Champ | Type | Description |
|---|---|---|
| `tmdbId` | `number` | ID TMDB du film ou de la série |
| `mediaType` | `"movie" \| "tv"` | Type de média |
| `downloadedBytes` | `number` | Octets déjà téléchargés (≥ 0) |
| `totalBytes` | `number` | Taille totale en octets (> 0) |
| `estimatedTimeLeft` | `string` | Durée restante estimée, format libre |
| `issue` | `string \| null` (optionnel) | Message de Radarr/Sonarr quand une intervention humaine est nécessaire |

`items` est l'état complet des files : une demande absente perd sa progression et son alerte. L'agent envoie donc aussi une liste vide.

L'agent doit :
1. Interroger régulièrement les API Radarr (`GET /api/v3/queue`) et Sonarr (`GET /api/v3/queue`) locales
2. Mapper les entrées en cours vers le format ci-dessus (associer à un tmdbId via l'API de chaque *arr)
3. POST le tout vers Railway toutes les ~30 secondes

Les items dont le `tmdbId + mediaType` n'existe pas en base sont ignorés silencieusement.
