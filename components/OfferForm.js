'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/client.js';

export default function OfferForm({ listingId, canBuy, canTrade, myCards }) {
  const router = useRouter();
  const [kind, setKind] = useState(canBuy ? 'buy' : 'trade');
  const [give, setGive] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  async function send(e) {
    e.preventDefault();
    const [giveLang, giveId] = give.split('|');
    const r = await api('POST', '/api/offers', { listingId, kind, giveLang, giveId, note });
    if (!r.ok) { setErr(r.error); return; }
    router.push(`/offres/${r.data.id}`);
  }
  return (
    <details className="offer">
      <summary>Répondre à l’annonce</summary>
      <form onSubmit={send} className="miniform">
        {canBuy && canTrade && (
          <fieldset><legend className="sr">Type d’offre</legend>
            <label className="check"><input type="radio" checked={kind === 'buy'} onChange={() => setKind('buy')} /> Acheter</label>
            <label className="check"><input type="radio" checked={kind === 'trade'} onChange={() => setKind('trade')} /> Proposer un échange</label>
          </fieldset>
        )}
        {kind === 'trade' && (
          <label>Carte que je donne en échange
            <select value={give} onChange={(e) => setGive(e.target.value)} required>
              <option value="">— choisir dans ma collection —</option>
              {myCards.map((c) => <option key={`${c.lang}|${c.card_id}`} value={`${c.lang}|${c.card_id}`}>{c.name} ({c.lang}, ×{c.qty})</option>)}
            </select>
          </label>
        )}
        <label>Message (facultatif) <input type="text" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <button type="submit" className="btn">{kind === 'buy' ? 'Envoyer ma demande d’achat' : 'Proposer l’échange'}</button>
        {err && <p className="note err" role="alert">{err}</p>}
      </form>
    </details>
  );
}
