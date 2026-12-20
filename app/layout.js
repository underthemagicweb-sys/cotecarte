import './globals.css';
import Link from 'next/link';
import { SITE_NAME, SITE_TAGLINE } from '../lib/config.js';
import { resolveLang } from '../lib/lang-server.js';
import FlagBar from '../components/FlagBar.js';

export const metadata = {
  title: { default: `${SITE_NAME} — ${SITE_TAGLINE}`, template: `%s — ${SITE_NAME}` },
  description: "Prix Cardmarket des cartes à collectionner en 8 langues, hausses et baisses sur 10 jours, et classeurs de votre collection.",
};
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  const lang = resolveLang();
  return (
    <html lang="fr">
      <body>
        <header className="top">
          <Link href="/" className="brand">{SITE_NAME}</Link>
          <nav aria-label="Navigation principale">
            <Link href="/">Rechercher</Link>
            <Link href="/classeurs">Mes classeurs</Link>
          </nav>
          <FlagBar current={lang} />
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
