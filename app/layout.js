import './globals.css';
import Link from 'next/link';
import { SITE_NAME, SITE_TAGLINE } from '../lib/config.js';
import { resolveLang } from '../lib/lang-server.js';
import { currentUser } from '../lib/session.js';
import { pendingForMe } from '../lib/market.js';
import FlagBar from '../components/FlagBar.js';
import Nav from '../components/Nav.js';
import Logo from '../components/Logo.js';
import VerifyBanner from '../components/VerifyBanner.js';

export const metadata = {
  title: { default: `${SITE_NAME} — ${SITE_TAGLINE}`, template: `%s — ${SITE_NAME}` },
  description: "Complétez vos albums Pokémon : prix Cardmarket en 8 langues, jauge par série, vente et échange entre collectionneurs.",
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#101a3a' };

export default async function RootLayout({ children }) {
  const lang = resolveLang();
  let user = null, pending = 0;
  try { user = await currentUser(); if (user) pending = await pendingForMe(user.id); } catch { /* base indisponible : pages publiques seulement */ }
  return (
    <html lang="fr">
      <body>
        <header className="top">
          <Link href="/" className="brand"><Logo />{SITE_NAME}</Link>
          {user ? <Nav pending={pending} name={user.displayName} /> : <nav className="nav"><Link className="navitem" href="/connexion">Se connecter</Link><Link className="navitem on" href="/inscription">Créer un compte</Link></nav>}
          {user && <FlagBar current={lang} />}
        </header>
        {user && !user.verified && <VerifyBanner email={user.email} />}
        <main id="main">{children}</main>
        <footer className="foot">
          <p>
            Prix indicatifs issus de Cardmarket via TCGdex, sans valeur de conseil en investissement.
            {' '}{SITE_NAME} n’est affilié ni à Nintendo, ni à The Pokémon Company, ni à Cardmarket.
          </p>
          <p><Link href="/legal">Mentions légales, conditions et confidentialité</Link></p>
        </footer>
      </body>
    </html>
  );
}
