import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUserPage } from '../../../lib/session.js';
import { getAlbum } from '../../../lib/collection.js';
import { availabilityForSet } from '../../../lib/market.js';
import { getSet } from '../../../lib/tcgdex.js';
import { langLabel } from '../../../lib/langs.js';
import Gauge from '../../../components/Gauge.js';
import Flag from '../../../components/Flag.js';
import HoldingControls from '../../../components/HoldingControls.js';

export const dynamic = 'force-dynamic';
const eur = (c) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(c / 100);

export default async function AlbumPage({ params }) {
  const user = await requireUserPage();
  const album = await getAlbum(user.id, params.id);
  if (!album) notFound();
  const isSet = album.kind === 'set';

  let cards = album.items.map((i) => ({ id: i.card_id, name: i.name, image: i.image, lang: i.lang }));
  let apiDown = false, avail = {};
  if (isSet) {
    const set = await getSet(album.lang, album.set_id).catch(() => null);
    if (set?.cards.length) cards = set.cards.map((c) => ({ ...c, lang: album.lang }));
    else apiDown = true;
    avail = await availabilityForSet(user.id, album.lang, album.set_id);
  }
  const owned = new Map(album.items.map((i) => [`${i.lang}:${i.card_id}`, i]));
  const total = isSet ? (album.total || cards.length) : album.items.length;
  const missing = isSet ? Math.max(total - album.items.length, 0) : 0;

  const cover = album.logo ? <span className="albumcover"><img src={album.logo} alt="" /></span> : null;
  return (
    <div className="wrap">
      <p className="crumb"><Link href="/albums">← Mes albums</Link></p>
      <div className="sethead">
        {cover}
        <div>
          <h1>{isSet && <Flag code={album.lang} width={30} />} {album.name}</h1>
          <p className="meta">{isSet ? `${langLabel(album.lang)} · ${missing} carte(s) manquante(s)` : `Album personnalisé · ${album.items.length} carte(s)`}</p>
        </div>
        {isSet && <Gauge owned={album.items.length} total={total} label={`Progression de l’album ${album.name}`} />}
      </div>
      {apiDown && <p className="note err">La liste complète de la série est momentanément indisponible : seules vos cartes sont affichées.</p>}
      {isSet && missing > 0 && <p className="note">Les cartes grisées sont celles qui vous manquent. Cliquez dessus pour voir leur prix, ou consultez le <Link href="/marche">marché</Link>.</p>}

      {cards.length === 0 && <p className="note">Cet album est vide. Ouvrez la fiche d’une carte de votre collection pour l’ajouter à cet album.</p>}
      <ul className="cgrid">
        {cards.map((c) => {
          const mine = owned.get(`${c.lang}:${c.id}`);
          const a = avail[c.id];
          return (
            <li key={`${c.lang}:${c.id}`} className={mine ? 'cell own' : 'cell miss'}>
              <Link href={`/card/${encodeURIComponent(c.id)}?lang=${c.lang}`} className="tile">
                <span className="cardimg">{c.image ? <img src={c.image} alt="" loading="lazy" width="245" height="337" /> : <span className="noimg">Pas d’image</span>}</span>
                <span className="tname">{c.name}</span>
              </Link>
              {mine ? (
                <HoldingControls lang={c.lang} id={c.id} qty={mine.qty} albumId={isSet ? null : album.id} />
              ) : (
                <span className="tid">{a ? <Link href="/marche">{a.n} annonce(s){a.best != null ? ` dès ${eur(a.best)}` : ' (échange)'}</Link> : 'Manquante'}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
