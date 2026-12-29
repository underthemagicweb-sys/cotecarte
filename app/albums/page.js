import Link from 'next/link';
import { requireUserPage } from '../../lib/session.js';
import { listAlbums } from '../../lib/collection.js';
import { langLabel } from '../../lib/langs.js';
import Gauge from '../../components/Gauge.js';
import Flag from '../../components/Flag.js';
import Empty from '../../components/Empty.js';
import NewAlbum from '../../components/NewAlbum.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mes albums' };

const spine = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 48% 30%)`; };

function Cover({ a }) {
  if (a.logo) return <span className="albumcover"><img src={a.logo} alt="" loading="lazy" /></span>;
  if (a.cover) return <span className="albumcover card"><img src={a.cover} alt="" loading="lazy" /></span>;
  return <span className="albumcover"><span className="ph">{a.name.slice(0, 2)}</span></span>;
}

export default async function Albums() {
  const user = await requireUserPage();
  const albums = await listAlbums(user.id);
  const sets = albums.filter((a) => a.kind === 'set');
  const custom = albums.filter((a) => a.kind === 'custom');
  return (
    <div className="wrap">
      <h1>Mes albums</h1>
      <p className="lead">Chaque carte ajoutée à votre collection se range automatiquement dans l’album de sa série.</p>

      <h2>Albums par série</h2>
      {sets.length === 0 && (
        <Empty title="Votre classeur est vide">Cherchez une carte, ouvrez sa fiche et ajoutez-la : l’album de sa série se crée tout seul, avec sa jauge de progression.
          {' '}<Link className="btn btn-gold btn-sm" href="/">Chercher une carte</Link></Empty>
      )}
      <ul className="albums">
        {sets.map((a) => (
          <li key={a.id}>
            <Link href={`/albums/${a.id}`} className="album" style={{ '--spine': spine(a.set_id) }}>
              <Cover a={a} />
              <span className="atitle"><Flag code={a.lang} width={22} /> <strong>{a.name}</strong></span>
              <span className="tid">{langLabel(a.lang)}</span>
              <Gauge owned={a.owned} total={a.total} label={`Progression de l’album ${a.name}`} />
            </Link>
          </li>
        ))}
      </ul>

      <h2>Albums personnalisés</h2>
      <p className="note">Rassemblez les cartes de votre choix : vos favorites, un deck, un Pokémon précis… Une carte reste comptée une seule fois dans votre collection.</p>
      <NewAlbum />
      <ul className="albums">
        {custom.map((a) => (
          <li key={a.id}>
            <Link href={`/albums/${a.id}`} className="album" style={{ '--spine': spine(a.id) }}>
              <Cover a={a} />
              <span className="atitle"><strong>{a.name}</strong></span>
              <span className="tid">{a.owned} carte(s)</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
