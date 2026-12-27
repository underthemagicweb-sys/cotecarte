import Link from 'next/link';
import { requireUserPage } from '../../lib/session.js';
import { listAlbums } from '../../lib/collection.js';
import { langLabel } from '../../lib/langs.js';
import Gauge from '../../components/Gauge.js';
import Flag from '../../components/Flag.js';
import NewAlbum from '../../components/NewAlbum.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mes albums' };

export default async function Albums() {
  const user = await requireUserPage();
  const albums = await listAlbums(user.id);
  const sets = albums.filter((a) => a.kind === 'set');
  const custom = albums.filter((a) => a.kind === 'custom');
  return (
    <div className="wrap">
      <h1>Mes albums</h1>
      <p className="lead">Chaque carte ajoutée à votre collection range automatiquement dans l’album de sa série.</p>

      <h2>Albums par série</h2>
      {sets.length === 0 && <p className="note">Aucune carte pour l’instant. <Link href="/">Cherchez une carte</Link> et ajoutez-la à votre collection : l’album de sa série sera créé pour vous.</p>}
      <ul className="albums">
        {sets.map((a) => (
          <li key={a.id}>
            <Link href={`/albums/${a.id}`} className="album">
              <span className="atitle"><Flag code={a.lang} width={22} /> <strong>{a.name}</strong></span>
              <span className="tid">{langLabel(a.lang)}</span>
              <Gauge owned={a.owned} total={a.total} label={`Progression de l’album ${a.name}`} />
            </Link>
          </li>
        ))}
      </ul>

      <h2>Albums personnalisés</h2>
      <NewAlbum />
      <ul className="albums">
        {custom.map((a) => (
          <li key={a.id}>
            <Link href={`/albums/${a.id}`} className="album">
              <span className="atitle"><strong>{a.name}</strong></span>
              <span className="tid">{a.owned} carte(s)</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
