'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/client.js';

export default function OfferActions({ offerId, status, iAmBuyer, kind, myConfirmed }) {
  const router = useRouter();
  const [err, setErr] = useState('');
  const [body, setBody] = useState('');
  async function act(action) {
    if (action === 'cancel' && !window.confirm('Annuler cette offre ?')) return;
    const r = await api('PATCH', `/api/offers/${offerId}`, { action });
    if (!r.ok) setErr(r.error); else { setErr(''); router.refresh(); }
  }
  async function say(e) {
    e.preventDefault();
    const r = await api('POST', `/api/offers/${offerId}/messages`, { body });
    if (!r.ok) setErr(r.error); else { setBody(''); setErr(''); router.refresh(); }
  }
  const confirmLabel = iAmBuyer
    ? (kind === 'buy' ? 'J’ai reçu la carte' : 'J’ai reçu ma carte')
    : (kind === 'buy' ? 'J’ai envoyé la carte et reçu le paiement' : 'J’ai envoyé ma carte');
  return (
    <div>
      <div className="actions">
        {!iAmBuyer && status === 'pending' && <><button type="button" className="btn" onClick={() => act('accept')}>Accepter</button><button type="button" className="btn btn-ghost" onClick={() => act('decline')}>Refuser</button></>}
        {status === 'accepted' && !myConfirmed && <button type="button" className="btn" onClick={() => act('confirm')}>{confirmLabel}</button>}
        {((iAmBuyer && ['pending', 'accepted'].includes(status)) || (!iAmBuyer && status === 'accepted')) && <button type="button" className="btn btn-ghost" onClick={() => act('cancel')}>Annuler l’offre</button>}
      </div>
      {status === 'accepted' && myConfirmed && <p className="note">Vous avez confirmé. En attente de l’autre personne.</p>}
      <form onSubmit={say} className="inline chat">
        <label className="sr" htmlFor="msg">Votre message</label>
        <input id="msg" type="text" value={body} maxLength={1000} placeholder="Écrire un message…" onChange={(e) => setBody(e.target.value)} required />
        <button type="submit" className="btn">Envoyer</button>
      </form>
      {err && <p className="note err" role="alert">{err}</p>}
    </div>
  );
}
