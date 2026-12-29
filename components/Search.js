'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icons.js';

async function fetchPage(term, lang, page, signal) {
  const res = await fetch(`/api/search?q=${encodeURIComponent(term)}&lang=${encodeURIComponent(lang)}&page=${page}`, { signal });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erreur inattendue.');
  return data;
}

export default function Search({ lang }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState({ status: 'idle', cards: [], error: '', page: 1, hasMore: false });

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setState({ status: 'idle', cards: [], error: '', page: 1, hasMore: false }); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setState((s) => ({ ...s, status: 'loading', error: '' }));
      try {
        const d = await fetchPage(term, lang, 1, ctrl.signal);
        setState({ status: 'done', cards: d.cards, error: '', page: 1, hasMore: d.hasMore });
      } catch (e) {
        if (e.name === 'AbortError') return;
        setState({ status: 'error', cards: [], error: e.message || 'Erreur réseau.', page: 1, hasMore: false });
      }
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, lang]);

  async function more() {
    const next = state.page + 1;
    setState((s) => ({ ...s, status: 'loading', error: '' }));
    try {
      const d = await fetchPage(q.trim(), lang, next, undefined);
      setState((s) => {
        const seen = new Set(s.cards.map((c) => c.id));
        return { status: 'done', cards: [...s.cards, ...d.cards.filter((c) => !seen.has(c.id))], error: '', page: next, hasMore: d.hasMore };
      });
    } catch (e) {
      setState((s) => ({ ...s, status: 'error', error: e.message || 'Erreur réseau.' }));
    }
  }

  const loadingFirst = state.status === 'loading' && state.cards.length === 0;
  return (
    <>
      <div className="searchbar">
        <label htmlFor="q" className="sr">Nom de la carte</label>
        <div className="searchbox">
          <Icon.search />
          <input id="q" className="search" type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)}
            placeholder="Nom d’une carte (dans la langue choisie)" autoComplete="off" />
        </div>
        <div aria-live="polite" className="status">
          {state.status === 'idle' && <p className="note">Tapez au moins 2 lettres, par exemple le nom d’un Pokémon.</p>}
          {state.status === 'loading' && state.cards.length > 0 && <p className="note">Chargement…</p>}
          {state.status === 'error' && <p className="note err" role="alert">{state.error}</p>}
          {state.status === 'done' && state.cards.length === 0 && (
            <p className="note">Aucune carte trouvée pour « {q.trim()} » dans cette langue. Essayez une autre orthographe, ou changez de langue avec les drapeaux.</p>
          )}
        </div>
      </div>
      {(state.cards.length > 0 || loadingFirst) && (
        <div className="homewrap">
          <ul className="grid">
            {loadingFirst && Array.from({ length: 8 }, (_, i) => (
              <li key={i} className="skel"><span className="tile"><span className="cardimg" /><span className="tname">&nbsp;</span></span></li>
            ))}
            {state.cards.map((c) => (
              <li key={c.id}>
                <Link href={`/card/${encodeURIComponent(c.id)}`} className="tile">
                  <span className="cardimg">{c.image ? <img src={c.image} alt="" loading="lazy" width="245" height="337" /> : <span className="noimg">Pas d’image</span>}</span>
                  <span className="tname">{c.name}</span>
                  <span className="tid">{c.id}</span>
                </Link>
              </li>
            ))}
          </ul>
          {state.hasMore && state.status !== 'loading' && (
            <p style={{ textAlign: 'center' }}><button type="button" className="btn btn-ghost" onClick={more}>Voir plus de résultats</button></p>
          )}
        </div>
      )}
    </>
  );
}
