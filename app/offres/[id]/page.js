import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUserPage } from '../../../lib/session.js';
import { getOffer } from '../../../lib/market.js';
import { SITE_NAME } from '../../../lib/config.js';
import OfferSteps from '../../../components/OfferSteps.js';
import OfferActions from '../../../components/OfferActions.js';

export const dynamic = 'force-dynamic';
const STATUS = { pending: 'En attente de réponse du vendeur', accepted: 'Acceptée : à vous de vous organiser', declined: 'Refusée', cancelled: 'Annulée', completed: 'Terminée : les cartes ont été transférées dans vos collections' };
const eur = (c) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(c / 100);

export default async function OfferPage({ params }) {
  const user = await requireUserPage();
  const o = await getOffer(user.id, params.id);
  if (!o) notFound();
  const other = o.i_am_buyer ? o.seller_name : o.buyer_name;
  const myConfirmed = o.i_am_buyer ? o.buyer_confirmed : o.seller_confirmed;
  const open = ['pending', 'accepted'].includes(o.status);
  return (
    <div className="wrap narrow">
      <p className="crumb"><Link href="/offres">← Mes offres</Link></p>
      <h1>{o.kind === 'buy' ? 'Achat' : 'Échange'} avec {other}</h1>
      <p className="meta">{STATUS[o.status]}</p>
      <OfferSteps status={o.status} buyerConfirmed={o.buyer_confirmed} sellerConfirmed={o.seller_confirmed} />
      <ul className="vlist">
        <li><span>Carte de l’annonce</span><strong>{o.card_name}</strong></li>
        {o.kind === 'buy'
          ? <li><span>Prix convenu</span><strong>{eur(o.price_cents)}</strong></li>
          : <li><span>Carte proposée en échange</span><strong>{o.give_card_name}</strong></li>}
        <li><span>Confirmation de l’acheteur</span><strong>{o.buyer_confirmed ? 'Oui' : 'Non'}</strong></li>
        <li><span>Confirmation du vendeur</span><strong>{o.seller_confirmed ? 'Oui' : 'Non'}</strong></li>
      </ul>
      {open && (
        <p className="warn">
          Le paiement et l’envoi se font directement entre vous : {SITE_NAME} ne détient pas l’argent. Privilégiez un envoi suivi,
          payez par un moyen protégé (PayPal « biens et services », par exemple, jamais « proches »), et ne confirmez qu’une fois la carte reçue ou le paiement reçu.
        </p>
      )}
      <OfferActions offerId={o.id} status={o.status} iAmBuyer={o.i_am_buyer} kind={o.kind} myConfirmed={myConfirmed} />
      <h2 className="subh">Messages</h2>
      {o.messages.length === 0 && <p className="note">Aucun message pour l’instant.</p>}
      <ul className="msgs">
        {o.messages.map((m) => (
          <li key={m.id} className={m.sender_id === user.id ? 'me' : 'them'}><span className="tid">{m.display_name} · {new Date(m.created_at).toLocaleString('fr-FR')}</span><br />{m.body}</li>
        ))}
      </ul>
    </div>
  );
}
