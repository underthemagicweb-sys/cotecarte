'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as B from '../lib/binders.js';

export default function AddToBinder({ id, lang }) {
  const [state, setState] = useState(null);
  const [sel, setSel] = useState('__new');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState({ ok: true, text: '' });

  useEffect(() => { const s = B.loadState(); setState(s); setSel(s.binders[0]?.id || '__new'); }, []);
  if (!state) return null;

  function add() {
    let s = state, target = sel;
    if (sel === '__new' || !s.binders.some((b) => b.id === sel)) {
      target = B.newId();
      s = B.createBinder(s, name.trim() || 'Ma collection', target);
    }
    s = B.addCard(s, target, { id, lang });
    if (!B.saveState(s)) { setMsg({ ok: false, text: 'Impossible d’enregistrer : le stockage du navigateur est bloqué.' }); return; }
    setState(s); setSel(target); setName('');
    setMsg({ ok: true, text: `Ajoutée au classeur « ${s.binders.find((b) => b.id === target).name} ».` });
  }

  return (
    <div className="addbinder">
      <label htmlFor="binder-sel" className="sr">Classeur</label>
      <select id="binder-sel" value={sel} onChange={(e) => setSel(e.target.value)}>
        {state.binders.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        <option value="__new">Nouveau classeur…</option>
      </select>
      {sel === '__new' && (
        <input type="text" value={name} maxLength={40} placeholder="Nom du classeur" aria-label="Nom du nouveau classeur" onChange={(e) => setName(e.target.value)} />
      )}
      <button type="button" className="btn" onClick={add}>Ajouter à mon classeur</button>
      {msg.text && (
        <p className={msg.ok ? 'note' : 'note err'} role="status">
          {msg.text} {msg.ok && <Link href="/classeurs">Voir mes classeurs</Link>}
        </p>
      )}
    </div>
  );
}
