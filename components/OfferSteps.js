import { Icon } from './Icons.js';

export default function OfferSteps({ status, buyerConfirmed, sellerConfirmed }) {
  if (['declined', 'cancelled'].includes(status)) return <p className={`warn`}>{status === 'declined' ? 'Cette offre a été refusée.' : 'Cette offre a été annulée.'}</p>;
  const rank = { pending: 1, accepted: 2, completed: 4 }[status] || 1;
  const conf = (buyerConfirmed ? 1 : 0) + (sellerConfirmed ? 1 : 0);
  const steps = ['Offre envoyée', 'Acceptée par le vendeur', `Envoi et réception${status === 'accepted' ? ` (${conf}/2 confirmations)` : ''}`, 'Terminée : cartes transférées'];
  return (
    <ol className="osteps" aria-label="Avancement de l’offre">
      {steps.map((l, i) => {
        const done = i + 1 < rank || status === 'completed';
        const cur = i + 1 === rank && status !== 'completed';
        return <li key={l} className={done ? 'done' : cur ? 'cur' : ''} aria-current={cur ? 'step' : undefined}><span className="stepdot">{done ? <Icon.check /> : i + 1}</span><span>{l}</span></li>;
      })}
    </ol>
  );
}
