import Link from 'next/link';
import { requireUserPage } from '../../lib/session.js';
import { resolveLang } from '../../lib/lang-server.js';
import { langLabel } from '../../lib/langs.js';
import { matchesForSale, tradeMatches, browseListings, myListings, mySurplus } from '../../lib/market.js';
import { CONDITION_LABELS } from '../../lib/conditions.js';
import Cond from '../../components/Cond.js';
import ConditionHelp from '../../components/ConditionHelp.js';
import HoldingControls from '../../components/HoldingControls.js';
import CancelListing from '../../components/CancelListing.js';
import Flag from '../../components/Flag.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Marché' };
const eur = (c) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(c / 100);
const gapOf = (l) => (l.ref_cents ? Math.round((l.price_cents / l.ref_cents - 1) * 100) : null);
const cardLink = (lang, id) => `/card/${encodeURIComponent(id)}?lang=${lang}`;

function Row({ l }) {
  const gap = l.price_cents != null ? gapOf(l) : null;
  return (
    <li className="mrow2">
      <Link href={cardLink(l.lang, l.card_id)} className="rowmain">
        {l.image ? <img src={l.image} alt="" width="48" height="67" loading="lazy" /> : <span className="noimg sm" />}
        <span><strong>{l.card_name}</strong><br /><span className="tid"><Flag code={l.lang} width={16} /> <Cond code={l.condition} /> {CONDITION_LABELS[l.condition]} · ×{l.qty} · {l.seller_name}{l.seller_verified ? ' ✓' : ''} ({l.seller_done})</span></span>
      </Link>
      <span className="mprice">
        <strong>{l.price_cents != null ? eur(l.price_cents) : 'Échange'}</strong>
        {gap != null && <span className={gap <= 0 ? 'delta up' : 'delta down'}>{gap > 0 ? '+' : ''}{gap} % vs Cardmarket</span>}
      </span>
    </li>
  );
}

export default async function Marche({ searchParams }) {
  const user = await requireUserPage();
  const lang = resolveLang();
  const q = typeof searchParams?.q === 'string' ? searchParams.q : '';
  const [deals, trades, recent, mine, surplus] = await Promise.all([
    matchesForSale(user.id), tradeMatches(user.id), browseListings({ lang, q }), myListings(user.id), mySurplus(user.id),
  ]);
  return (
    <div className="wrap">
      <h1>Marché <ConditionHelp /></h1>
      <p className="lead">Vendez vos doubles, achetez ou échangez les cartes qui manquent à vos albums. Paiement et envoi se font entre vous.</p>

      <h2>Pour compléter vos albums</h2>
      {deals.length === 0 ? <p className="note">Aucune annonce pour les cartes qui vous manquent pour l’instant. Ajoutez des cartes à votre collection pour créer des albums : nous surveillons le marché à votre place.</p>
        : <ul className="mlist">{deals.map((l) => <Row key={l.id} l={l} />)}</ul>}

      <h2>Échanges possibles</h2>
      {trades.length === 0 ? <p className="note">Aucun échange à double sens trouvé. Ils apparaissent quand un collectionneur a une carte qui vous manque et qu’un de vos doubles lui manque.</p> : (
        <ul className="mlist">
          {trades.map((t) => (
            <li key={t.sellerId} className="trade">
              <strong>{t.sellerName}</strong> a : {t.want.map((w) => <Link key={w.listingId} href={cardLink(w.lang, w.cardId)} className="chip">{w.name}</Link>)}
              <br />Il lui manque, et vous en avez en double : {t.give.map((g) => <span key={`${g.lang}${g.cardId}`} className="chip static">{g.name}</span>)}
            </li>
          ))}
        </ul>
      )}

      <h2>Annonces récentes ({langLabel(lang)})</h2>
      <form method="get" className="inline">
        <label className="sr" htmlFor="mq">Rechercher une carte en vente</label>
        <input id="mq" name="q" type="search" defaultValue={q} maxLength={60} placeholder="Nom de la carte" />
        <button type="submit" className="btn">Chercher</button>
      </form>
      {recent.length === 0 ? <p className="note">Aucune annonce dans cette langue.</p> : <ul className="mlist">{recent.map((l) => <Row key={l.id} l={l} />)}</ul>}

      <h2>Mes annonces</h2>
      {mine.length === 0 ? <p className="note">Vous n’avez aucune annonce. Depuis vos albums, utilisez « Vendre / échanger » sous une carte.</p> : (
        <ul className="mlist">
          {mine.map((l) => (
            <li key={l.id} className="mrow2">
              <Link href={cardLink(l.lang, l.card_id)} className="rowmain"><span><strong>{l.card_name}</strong><br /><span className="tid"><Flag code={l.lang} width={16} /> <Cond code={l.condition} /> {CONDITION_LABELS[l.condition]} · ×{l.qty}{l.accepts_trade ? ' · échange accepté' : ''}{l.open_offers ? ` · ${l.open_offers} offre(s)` : ''}</span></span></Link>
              <span className="mprice"><strong>{l.price_cents != null ? eur(l.price_cents) : 'Échange'}</strong><CancelListing id={l.id} /></span>
            </li>
          ))}
        </ul>
      )}

      {surplus.length > 0 && (
        <>
          <h2>Mes doubles à proposer</h2>
          <ul className="mlist">
            {surplus.map((s) => (
              <li key={`${s.lang}:${s.card_id}`} className="mrow2">
                <Link href={cardLink(s.lang, s.card_id)} className="rowmain"><span><strong>{s.name}</strong><br /><span className="tid"><Flag code={s.lang} width={16} /> {s.free} exemplaire(s) disponible(s)</span></span></Link>
                <HoldingControls lang={s.lang} id={s.card_id} qty={s.qty} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
