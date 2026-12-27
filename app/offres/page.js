import Link from 'next/link';
import { requireUserPage } from '../../lib/session.js';
import { listOffers } from '../../lib/market.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Offres' };
const STATUS = { pending: 'En attente', accepted: 'Acceptée', declined: 'Refusée', cancelled: 'Annulée', completed: 'Terminée' };
const eur = (c) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(c / 100);

export default async function Offres() {
  const user = await requireUserPage();
  const offers = await listOffers(user.id);
  return (
    <div className="wrap">
      <h1>Mes offres</h1>
      {offers.length === 0 && <p className="note">Aucune offre. Répondez à une annonce depuis la fiche d’une carte ou depuis le <Link href="/marche">marché</Link>.</p>}
      <ul className="mlist">
        {offers.map((o) => (
          <li key={o.id} className="mrow2">
            <Link href={`/offres/${o.id}`} className="rowmain">
              {o.image ? <img src={o.image} alt="" width="48" height="67" loading="lazy" /> : <span className="noimg sm" />}
              <span><strong>{o.card_name}</strong><br /><span className="tid">
                {o.i_am_buyer ? `Vous → ${o.seller_name}` : `${o.buyer_name} → vous`} · {o.kind === 'buy' ? `achat ${eur(o.price_cents)}` : `échange contre ${o.give_card_name}`}
              </span></span>
            </Link>
            <span className={`pill s-${o.status}`}>{STATUS[o.status]}{!o.i_am_buyer && o.status === 'pending' ? ' · à traiter' : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
