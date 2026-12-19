import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getCard, isValidId } from '../../../lib/tcgdex.js';
import PriceChart from '../../../components/PriceChart.js';
import WatchButton from '../../../components/WatchButton.js';

export const revalidate = 3600;

const eur = (n) =>
  typeof n === 'number' && Number.isFinite(n)
    ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n)
    : '—';

async function load(id) {
  if (!isValidId(id)) return { card: null, error: false };
  try { return { card: await getCard(id), error: false }; } catch { return { card: null, error: true }; }
}

export async function generateMetadata({ params }) {
  const { card } = await load(params.id);
  return { title: card ? `${card.name} — prix` : 'Carte' };
}

export default async function CardPage({ params }) {
  const { card, error } = await load(params.id);
  if (error) {
    return (
      <div className="wrap">
        <p className="note err" role="alert">Le service de prix ne répond pas. Rechargez la page dans un instant.</p>
        <p><Link href="/">Retour à la recherche</Link></p>
      </div>
    );
  }
  if (!card) notFound();

  const p = card.pricing;
  const v = card.verdict;
  const cmUrl = `https://www.cardmarket.com/fr/Pokemon/Products/Search?searchString=${encodeURIComponent(card.name)}`;

  return (
    <div className="wrap detail">
      <div className="visual">
        {card.image ? <img src={card.image} alt={`Carte ${card.name}`} width="420" height="586" /> : <div className="noimg big">Pas d’image</div>}
      </div>
      <div>
        <p className="crumb"><Link href="/">← Nouvelle recherche</Link></p>
        <h1>{card.name}</h1>
        <p className="meta">
          {[card.setName, card.localId && `n° ${card.localId}`, card.rarity].filter(Boolean).join(', ')}
        </p>

        <section className={`verdict v-${v.level}`} aria-label="Verdict">
          <strong>{v.label}</strong>
          <span>{v.detail}</span>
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
            {p.updated && <p className="note">Données Cardmarket mises à jour le {new Date(p.updated).toLocaleDateString('fr-FR')}.</p>}
          </>
        ) : (
          <p className="note">Cette carte n’a pas de prix Cardmarket disponible.</p>
        )}

        <div className="actions">
          <WatchButton id={card.id} />
          <a className="btn btn-ghost" href={cmUrl} target="_blank" rel="noopener noreferrer">Voir sur Cardmarket</a>
        </div>
        <p className="note">Prix de la version normale en état correct. L’état réel de votre carte, sa langue et son édition peuvent changer sa valeur.</p>
      </div>
    </div>
  );
}
