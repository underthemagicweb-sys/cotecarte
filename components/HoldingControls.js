'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/client.js';

const CONDS = [['MT', 'Mint'], ['NM', 'Near Mint'], ['EX', 'Excellent'], ['GD', 'Bon'], ['LP', 'Légèrement joué'], ['PL', 'Joué'], ['PO', 'Abîmé']];

export default function HoldingControls({ lang, id, qty, albumId = null, sellable = true }) {
  const router = useRouter();
  const [msg, setMsg] = useState({ ok: true, text: '' });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ condition: 'NM', qty: 1, price: '', acceptsTrade: false, note: '' });

  async function change(next) {
    const r = next > qty
      ? await api('POST', '/api/collection', { id, lang })
      : await api('PATCH', '/api/collection', { id, lang, qty: next });
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    router.refresh();
  }
  async function sell(e) {
    e.preventDefault();
    const r = await api('POST', '/api/listings', { id, lang, ...f, qty: Number(f.qty) });
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    setOpen(false); setMsg({ ok: true, text: 'Annonce publiée.' }); router.refresh();
  }
  async function removeFromAlbum() {
    const r = await api('DELETE', `/api/albums/${albumId}/items`, { id, lang });
    if (!r.ok) setMsg({ ok: false, text: r.error }); else router.refresh();
  }

  return (
    <div className="hc">
      <span className="qty">
        <button type="button" className="qbtn" aria-label="Retirer un exemplaire" onClick={() => change(qty - 1)}>−</button>
        <span aria-label={`${qty} exemplaire(s)`}>{qty}</span>
        <button type="button" className="qbtn" aria-label="Ajouter un exemplaire" onClick={() => change(qty + 1)}>+</button>
      </span>
      {sellable && <button type="button" className="linkbtn" onClick={() => setOpen(!open)} aria-expanded={open}>Vendre / échanger</button>}
      {albumId && <button type="button" className="linkbtn" onClick={removeFromAlbum}>Retirer de l’album</button>}
      {open && (
        <form onSubmit={sell} className="miniform">
          <label>État <select value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })}>{CONDS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></label>
          <label>Quantité <input type="number" min="1" max={qty} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></label>
          <label>Prix (€, vide = échange seul) <input type="text" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="ex. 4,50" /></label>
          <label className="check"><input type="checkbox" checked={f.acceptsTrade} onChange={(e) => setF({ ...f, acceptsTrade: e.target.checked })} /> J’accepte les échanges</label>
          <label>Note <input type="text" maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <button type="submit" className="btn">Publier l’annonce</button>
        </form>
      )}
      {msg.text && <p className={msg.ok ? 'note' : 'note err'} role="status">{msg.text}</p>}
    </div>
  );
}
