# Cotecarte

Prix Cardmarket de cartes à collectionner en 8 langues (choix par drapeau), verdict d'achat, classement des plus fortes
hausses et baisses sur 10 jours, et classeurs de collection. Next.js 14. Données : API ouverte TCGdex.

## Lancer en local
    npm install
    npm run check:api    # À FAIRE EN PREMIER : teste les 8 langues contre la vraie API (prix, images, recherche)
    npm run dev          # http://localhost:3000

## Vérifier
    npm test                         # tests unitaires
    npm run build && npm run smoke   # bout en bout (faux TCGdex + script de relevé + serveur de production)

## Déployer
1. **Vercel** : poussez le dossier sur GitHub, importez-le sur vercel.com, Deploy (sans réglage).
2. **Base de données (pour le classement 10 jours)** : dans Vercel > Storage / Marketplace, ajoutez **Upstash Redis** (offre gratuite)
   et connectez-la au projet : les variables d'environnement sont ajoutées automatiquement. Redéployez.
3. **Relevé quotidien** : dans GitHub > Settings > Secrets and variables > Actions, créez `UPSTASH_REDIS_REST_URL` et
   `UPSTASH_REDIS_REST_TOKEN` (valeurs visibles dans la console Upstash, onglet REST API). Puis onglet Actions >
   « Relevé quotidien des prix » > Run workflow pour lancer le premier relevé. Il tourne ensuite chaque jour.
4. Complétez `app/legal/page.js` (marqueurs [À COMPLÉTER]) et changez le nom dans `lib/config.js`.

Le classement affiche la vraie variation sur ~10 jours dès qu'un relevé de 2 à 14 jours existe. Avant, il compare au prix moyen 7 jours
(et l'indique à l'écran). Les relevés portent sur les `SNAPSHOT_RECENT_SETS` séries les plus récentes de chaque langue
(4 par défaut) ; pour viser des séries précises : `SNAPSHOT_SETS=sv08,sv09` dans le workflow.

## Connexions à l'API TCGdex (toutes dans `lib/tcgdex.js`)
Basé sur la documentation officielle (https://tcgdex.dev/fr/rest) : requêtes GET en HTTPS, JSON, sans clé.

| Usage | Appel |
|---|---|
| Recherche (24 par page) | `GET /v2/{lang}/cards?name=…&pagination:page=N&pagination:itemsPerPage=24` |
| Fiche et prix | `GET /v2/{lang}/cards/{id}` : `pricing.cardmarket` (EUR, peut valoir `null`) et `variants_detailed[].pricing` |
| Séries récentes | `GET /v2/{lang}/sets` (triées par date de sortie) puis `GET /v2/{lang}/sets/{id}` (cartes, `releaseDate`, `serie`) |
| Exclusion TCG Pocket | `GET /v2/{lang}/series/tcgp` : cartes numériques, sans prix |
| Images | `{image}/low.webp` (245×337) ou `{image}/high.webp` (600×825) |

Points de la documentation pris en compte : pas de limite officielle (cache d'une heure, 4 requêtes en parallèle au relevé, une relance sur erreur 5xx/429),
`pricing.cardmarket` nul pour certaines cartes, syntaxe de filtre (`eq:`, `*`, `|`) neutralisée dans la recherche,
données absentes pour pt-pt, nl, pl et ru (non proposées).

## Variables
`TCGDEX_BASE` (défaut `https://api.tcgdex.net/v2`), `UPSTASH_REDIS_REST_URL`/`_TOKEN` (ou `KV_REST_API_URL`/`_TOKEN`),
`SNAPSHOT_RECENT_SETS`, `SNAPSHOT_SETS`, `SNAPSHOT_CONCURRENCY`.
