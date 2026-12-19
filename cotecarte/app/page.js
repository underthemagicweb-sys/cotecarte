'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function Home() {
  const [q, setQ] = useState('');
  const [state, setState] = useState({ status: 'idle', cards: [], error: '' });

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setState({ status: 'idle', cards: [], error: '' }); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setState((s) => ({ ...s, status: 'loading', error: '' }));
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erreur inattendue.');
        setState({ status: 'done', cards: data.cards, error: '' });
      } catch (e) {
        if (e.name === 'AbortError') return;
        setState({ status: 'error', cards: [], error: e.message || 'Erreur réseau.' });
      }
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  return (
    <div className="wrap">
      <h1 className="hero">Combien vaut vraiment cette carte ?</h1>
      <p className="lead">Tapez le nom d’une carte. Vous voyez son prix en euros et si c’est le bon moment pour l’acheter.</p>

      <label htmlFor="q" className="sr">Nom de la carte</label>
      <input
        id="q" className="search" type="search" value={q} maxLength={60}
        onChange={(e) => setQ(e.target.value)} placeholder="Dracaufeu, Pikachu, Mewtwo…"
        autoComplete="off" autoFocus
      />

      <div aria-live="polite" className="status">
        {state.status === 'loading' && <p className="note">Recherche en cours…</p>}
        {state.status === 'error' && <p className="note err" role="alert">{state.error}</p>}
        {state.status === 'done' && state.cards.length === 0 && (
          <p className="note">Aucune carte trouvée pour « {q.trim()} ». Essayez le nom français ou une orthographe plus courte.</p>
        )}
      </div>

      {state.cards.length > 0 && (
        <ul className="grid">
          {state.cards.map((c) => (
            <li key={c.id}>
              <Link href={`/card/${encodeURIComponent(c.id)}`} className="tile">
                {c.image ? <img src={c.image} alt="" loading="lazy" width="245" height="342" /> : <div className="noimg">Pas d’image</div>}
                <span className="tname">{c.name}</span>
                <span className="tid">{c.id}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
