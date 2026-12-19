# Cotecarte

Recherche d'une carte, prix Cardmarket en euros, verdict (prix élevé / dans la norme / bon moment) et liste de suivi locale.
Next.js 14, aucune base de données, aucune clé d'API.

## Lancer en local
    npm install
    npm run dev          # http://localhost:3000

## Vérifier
    npm test             # tests unitaires
    npm run build && npm run smoke   # test de bout en bout avec un faux serveur TCGdex

## Déployer (Vercel, gratuit)
1. Poussez le dossier sur GitHub.
2. vercel.com > Add New Project > importez le dépôt > Deploy (aucun réglage).
3. Complétez `app/legal/page.js` (marqueurs [À COMPLÉTER]) et changez le nom dans `lib/config.js`.

## Variable optionnelle
`TCGDEX_BASE` : remplace l'URL de l'API (défaut `https://api.tcgdex.net/v2/fr`).
