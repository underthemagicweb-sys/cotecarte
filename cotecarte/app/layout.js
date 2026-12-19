import './globals.css';
import Link from 'next/link';
import { SITE_NAME, SITE_TAGLINE } from '../lib/config.js';

export const metadata = {
  title: { default: `${SITE_NAME} — ${SITE_TAGLINE}`, template: `%s — ${SITE_NAME}` },
  description: "Cherchez une carte à collectionner, voyez son prix Cardmarket en euros et sachez si c'est le bon moment d'acheter.",
};
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <header className="top">
          <Link href="/" className="brand">{SITE_NAME}</Link>
          <nav aria-label="Navigation principale">
            <Link href="/">Rechercher</Link>
            <Link href="/suivi">Mon suivi</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <p>
            Prix indicatifs issus de Cardmarket via TCGdex, sans valeur de conseil en investissement.
            {' '}{SITE_NAME} n’est affilié ni à Nintendo, ni à The Pokémon Company, ni à Cardmarket.
          </p>
          <p><Link href="/legal">Mentions légales et confidentialité</Link></p>
        </footer>
      </body>
    </html>
  );
}
