# QZ7SK1M

## Déploiement
1. Extraire le zip et mettre **son contenu** à la racine du dépôt GitHub.
2. Netlify : Add new site > Import from Git. Aucun réglage de build à saisir. Nom du site : `qz7sk1m`.
3. Site configuration > Environment variables : créer `GSK_WEB_PASSWORD` (compte Keyrianus Snow) et `GSK_API_PASSWORD` (compte API for Windows), valeurs de la fiche de route, puis redéployer.

Netlify Blobs ne demande aucune configuration.

## Routes
- `POST /api/session/create`, `GET|PUT /api/session/SKXXXX`, `POST .../connect`, `DELETE` (admin)
- `/api/db?id=SKXXXX` (Sirius), `/api/sillons?id=SKXXXX` (Connect)
- `/api/GestskBack/` : `POST auth {user,password}`, `POST logout`, `GET|POST codes`, `GET|PATCH codes/SKXXXX`, `DELETE codes/SKXXXX?confirm=SKXXXX`, `GET statistics`, `GET export`, `POST restore`

## Sauvegarde / restauration
Boutons dans `/GestskBack/`, ou `scripts\gestskback.bat export` / `restore fichier.json`.

## Sauvegardes signées
Un fichier retouché est refusé. La clé est `GSK_BACKUP_KEY` (facultative, recommandée : longue et aléatoire), sinon `GSK_API_PASSWORD`. Changer de clé invalide les anciennes sauvegardes.

## À savoir
- Connaître un code SKXXXX donne accès à la session (lecture et écriture).
- Sirius s'ouvre sans compte : l'accès dépend uniquement du code de session (ou du mode local).

## Organisation
`netlify/functions/api.mjs` aiguille vers `netlify/lib/` (http, sessions, auth, session-routes, gestsk).

## Tests en local
`node --import ./tests/register.mjs tests/dev-server.mjs` puis http://localhost:8888 (stockage en mémoire).
