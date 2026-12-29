# Cotecarte

Compte obligatoire · albums automatiques par série avec jauge · albums personnalisés · prix Cardmarket en 8 langues ·
classement hausses/baisses sur 10 jours · marché entre collectionneurs (vente, achat, échange, messagerie).
Next.js 14 + PostgreSQL. Données de cartes : API ouverte TCGdex.

## Lancer en local
    npm install
    export DATABASE_URL=postgres://…      # une base PostgreSQL (les tables se créent seules)
    npm run check:api                     # teste les 8 langues contre la vraie API TCGdex
    npm run dev                           # http://localhost:3000

## Vérifier
    TEST_DATABASE_URL=postgres://… npm test                              # unitaires + intégration PostgreSQL
    DATABASE_URL=postgres://… npm run build && npm run smoke             # bout en bout (vide les tables de cette base !)
Utilisez une base de test dédiée : ces tests vident les tables.

## Déployer
1. **Base PostgreSQL** : sur vercel.com > votre projet > Storage, ajoutez **Neon** (offre gratuite). `DATABASE_URL` est ajoutée au projet automatiquement.
2. **Variables** (Settings > Environment Variables) : `APP_URL` (adresse du site) ; `RESEND_API_KEY` et `MAIL_FROM` pour les e-mails
   (compte gratuit sur resend.com ; pour écrire à tous les utilisateurs il faut y vérifier votre nom de domaine). Redéployez.
3. **Relevé quotidien des prix** : GitHub > Settings > Secrets and variables > Actions > secret `DATABASE_URL` (même valeur que sur Vercel),
   puis onglet Actions > « Relevé quotidien des prix » > Run workflow.
4. Complétez `app/legal/page.js` (marqueurs [À COMPLÉTER]) et le nom dans `lib/config.js`.

## E-mail de confirmation non reçu ?
1. Vercel > votre projet > Logs : cherchez `[mail]`. Le message indique la raison exacte (clé absente, refus du fournisseur…).
2. Resend > Emails : chaque tentative d'envoi y apparaît avec son statut.
3. Cause la plus fréquente : l'expéditeur de test `onboarding@resend.dev` n'écrit qu'à l'adresse du compte Resend. Créez le compte Resend avec l'adresse de test,
   ou vérifiez votre nom de domaine sur Resend et mettez `MAIL_FROM=Nom <contact@votre-domaine.fr>`.
4. Débloquer un compte de test sans e-mail (console SQL de votre base) :
   `UPDATE users SET email_verified_at = now() WHERE lower(email) = 'adresse@exemple.fr';`

## Sécurité en place
Mots de passe hachés (bcrypt), jeton de session aléatoire stocké haché, cookie HttpOnly + SameSite + Secure, limitation des tentatives en base,
réponses identiques pour e-mail inconnu / mauvais mot de passe, liens de confirmation et de réinitialisation à usage unique, contrôle d'origine sur les écritures,
requêtes SQL paramétrées, toutes les données d'un membre invisibles des autres, suppression de compte en cascade.

## Connexions à l'API TCGdex (lib/tcgdex.js)
Documentation : https://tcgdex.dev/fr/rest — GET, HTTPS, JSON, sans clé.
`/v2/{lang}/cards?name=…&pagination:…` (recherche) · `/cards/{id}` (fiche, prix Cardmarket, variantes) · `/sets` et `/sets/{id}` (séries, liste de cartes) ·
`/series/tcgp` (cartes TCG Pocket numériques, exclues) · images `{image}/low|high.webp`.
