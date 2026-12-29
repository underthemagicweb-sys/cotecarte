import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getCard, isValidId } from '../../../lib/tcgdex.js';
import { resolveLang } from '../../../lib/lang-server.js';
import { langLabel } from '../../../lib/langs.js';
import PriceChart from '../../../components/PriceChart.js';
import { requireUserPage } from '../../../lib/session.js';
import { getHolding, customAlbums, myHoldings } from '../../../lib/collection.js';
import { listingsForCard } from '../../../lib/market.js';
import { CONDITION_LABELS } from '../../../lib/conditions.js';
import Cond from '../../../components/Cond.js';
import ConditionHelp from '../../../components/ConditionHelp.js';
import InfoTip from '../../../components/InfoTip.js';
import CollectionPanel from '../../../components/CollectionPanel.js';
import OfferForm from '../../../components/OfferForm.js';
import CancelListing from '../../../components/CancelListing.js';
import Flag from '../../../components/Flag.js';

export const dynamic = 'force-dynamic';

const eur = (n) =>
  typeof n === 'number' && Number.isFinite(n)
    ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n)
    : '—';

const fmtDate = (u) => {
  const d = new Date(u);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('fr-FR');
};

async function load(id, lang) {
  if (!isValidId(id)) return { card: null, error: false };
  try { return { card: await getCard(id, lang), error: false }; } catch { return { card: null, error: true }; }
}

export async function generateMetadata({ params, searchParams }) {
  const { card } = await load(params.id, resolveLang(searchParams));
  return { title: card ? `${card.name} — prix` : 'Carte' };
}

export default async function CardPage({ params, searchParams }) {
  const user = await requireUserPage();
  const lang = resolveLang(searchParams);
  const { card, error } = await load(params.id, lang);
  if (error) {
    return (
      <div className="wrap">
        <p className="note err" role="alert">Le service de prix ne répond pas. Rechargez la page dans un instant.</p>
        <p><Link href="/">Retour à la recherche</Link></p>
      </div>
    );
  }
  if (!card) notFound();

  const [holding, albums, listings, mine] = await Promise.all([
    getHolding(user.id, lang, card.id), customAlbums(user.id), listingsForCard(lang, card.id), myHoldings(user.id),
  ]);
  const p = card.pricing;
  const v = card.verdict;
  const cmUrl = `https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString=${encodeURIComponent(card.name)}`;

  return (
    <div className="wrap detail">
      <div className="visual">
        <div className="cardimg">
          {card.image ? <img src={card.image} alt={`Carte ${card.name}`} width="420" height="578" /> : <div className="noimg big">Pas d’image dans cette langue</div>}
        </div>
      </div>
      <div>
        <p className="crumb"><Link href="/">← Nouvelle recherche</Link></p>
        <h1>{card.name}</h1>
        <p className="meta">
          <Flag code={lang} width={22} /> {langLabel(lang)}
          {[card.setName, card.localId && `n° ${card.localId}`, card.rarity].filter(Boolean).map((x) => `, ${x}`).join('')}
        </p>

        <section className={`verdict v-${v.level}`} aria-label="Verdict">
          <strong>{v.label}</strong>
          <span>{v.detail}</span>
          <InfoTip label="Comment lire ce verdict ?">
            <strong>Comment lire ce verdict</strong>
            Nous comparons le prix « tendance » de Cardmarket à la moyenne des 30 derniers jours : au moins 15 % au-dessus, le prix est élevé ; au moins 10 % en dessous, c’est un bon moment pour acheter.
            <span className="tid">Un repère, pas une garantie : une baisse peut venir d’une réimpression.</span>
          </InfoTip>
        </section>

        {p ? (
          <>
            <dl className="prices">
              <div><dt>Tendance</dt><dd>{eur(p.trend)}</dd></div>
              <div><dt>Prix le plus bas</dt><dd>{eur(p.low)}</dd></div>
              <div><dt>Moyenne 7 jours</dt><dd>{eur(p.avg7)}</dd></div>
              <div><dt>Moyenne 30 jours</dt><dd>{eur(p.avg30)}</dd></div>
            </dl>
            <PriceChart pricing={p} />
            {card.variantPrices.length > 0 && (
              <>
                <h2 className="subh">Prix par variante</h2>
                <ul className="vlist">
                  {card.variantPrices.map((x) => (
                    <li key={x.label}><span>{x.label}</span><strong>{eur(x.trend)}</strong></li>
                  ))}
                </ul>
              </>
            )}
            {p.updated && fmtDate(p.updated) && <p className="note">Données Cardmarket mises à jour le {fmtDate(p.updated)}.</p>}
          </>
        ) : (
          <p className="note">Cette carte n’a pas de prix Cardmarket disponible dans cette langue.</p>
        )}

        <CollectionPanel id={card.id} lang={lang} owned={holding?.qty || 0} albums={albums} />

        <h2 className="subh">Annonces de collectionneurs ({listings.length}) <ConditionHelp /></h2>
        {listings.length === 0 && <p className="note">Personne ne propose cette carte pour l’instant. Ajoutez-la à votre collection : si elle vous manque, nous vous préviendrons sur le <Link href="/marche">marché</Link> dès qu’une annonce apparaît.</p>}
        <ul className="vlist sales">
          {listings.map((l) => {
            const gap = p?.trend && l.price_cents != null ? Math.round(((l.price_cents / 100) / p.trend - 1) * 100) : null;
            return (
              <li key={l.id}>
                <div>
                  <strong>{l.price_cents != null ? eur(l.price_cents / 100) : 'Échange uniquement'}</strong>
                  {gap != null && <span className={gap <= 0 ? 'delta up' : 'delta down'}> {gap > 0 ? '+' : ''}{gap} % vs Cardmarket</span>}
                  <br /><span className="tid"><Cond code={l.condition} /> {CONDITION_LABELS[l.condition]} · ×{l.qty}{l.accepts_trade && l.price_cents != null ? ' · échange accepté' : ''}</span>
                  <br /><span className="tid">{l.seller_name}{l.seller_verified ? ' ✓' : ''} · {l.seller_done} échange(s)/vente(s) réussi(s)</span>
                  {l.note && <><br /><span className="tid">{l.note}</span></>}
                </div>
                {l.user_id === user.id
                  ? <CancelListing id={l.id} />
                  : <OfferForm listingId={l.id} canBuy={l.price_cents != null} canTrade={l.accepts_trade} myCards={mine} />}
              </li>
            );
          })}
        </ul>
        <div className="actions">
          <a className="btn btn-ghost btn-sm" href={cmUrl} target="_blank" rel="noopener noreferrer">Voir sur Cardmarket</a>
        </div>
        <p className="note">Prix de la version normale en état correct. Selon la source, le prix peut ne pas distinguer la langue de la carte ; son état réel et son édition peuvent aussi changer sa valeur.</p>
      </div>
    </div>
  );
}
