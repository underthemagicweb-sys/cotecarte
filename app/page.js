import { resolveLang } from '../lib/lang-server.js';
import Search from '../components/Search.js';
import Movers from '../components/Movers.js';

export const dynamic = 'force-dynamic';

export default function Home() {
  const lang = resolveLang();
  return (
    <div className="wrap">
      <h1 className="hero">Combien vaut vraiment cette carte ?</h1>
      <p className="lead">Choisissez la langue de la carte avec les drapeaux, puis tapez son nom. Vous voyez son prix en euros et si c’est le bon moment pour l’acheter.</p>
      <Search lang={lang} />
      <Movers lang={lang} />
    </div>
  );
}
