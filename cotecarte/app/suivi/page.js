'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readWatchlist, writeWatchlist } from '../../components/WatchButton.js';

const eur = (n) =>
  typeof n === 'number' ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n) : '—';

export default function Suivi() {
  const [state, setState] = useState({ status: 'loading', cards: [], failed: 0 });

  useEffect(() => {
    const ids = readWatchlist();
    if (ids.length === 0) { setState({ status: 'empty', cards: [], failed: 0 }); return; }
    let alive = true;
    fetch(`/api/cards?ids=${encodeURIComponent(ids.join(','))}`)
      .then((r) => r.json())
      .then((d) => alive && setState({ status: 'done', cards: d.cards || [], failed: d.failed || 0 }))
      .catch(() => alive && setState({ status: 'error', cards: [], failed: 0 }));
    return () => { alive = false; };
  }, []);

  function remove(id) {
    writeWatchlist(readWatchlist().filter((x) => x !== id));
    setState((s) => {
      const cards = s.cards.filter((c) => c.id !== id);
      return { ...s, cards, status: cards.length ? s.status : 'empty' };
    });
  }

  const total = state.cards.reduce((sum, c) => sum + (c.pricing?.trend || 0), 0);

  return (
    <div className="wrap">
      <h1>Mon suivi</h1>
      <p className="lead">Vos cartes suivies sont enregistrées dans ce navigateur uniquement.</p>

      {state.status === 'loading' && <p className="note">Chargement…</p>}
      {state.status === 'error' && <p className="note err" role="alert">Impossible de charger vos cartes. Réessayez dans un instant.</p>}
      {state.status === 'empty' && <p className="note">Aucune carte suivie. <Link href="/">Cherchez une carte</Link> et choisissez « Suivre cette carte ».</p>}
      {state.failed > 0 && <p className="note err">{state.failed} carte(s) n’ont pas pu être chargées.</p>}

      {state.cards.length > 0 && (
        <>
          <ul className="rows">
            {state.cards.map((c) => (
              <li key={c.id} className="row">
                <Link href={`/card/${encodeURIComponent(c.id)}`} className="rowmain">
                  {c.image ? <img src={c.image} alt="" width="56" height="78" loading="lazy" /> : <span className="noimg sm" />}
                  <span><strong>{c.name}</strong><br /><span className="tid">{c.id}</span></span>
                </Link>
                <span className={`pill v-${c.verdict.level}`}>{c.verdict.label}</span>
                <span className="price">{eur(c.pricing?.trend)}</span>
                <button type="button" className="btn btn-ghost" onClick={() => remove(c.id)}>Retirer</button>
              </li>
            ))}
          </ul>
          <p className="total">Valeur totale (tendance) : <strong>{eur(total)}</strong></p>
        </>
      )}
    </div>
  );
}
