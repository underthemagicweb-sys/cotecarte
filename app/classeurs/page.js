'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Flag from '../../components/Flag.js';
import * as B from '../../lib/binders.js';

const eur = (n) => (typeof n === 'number' ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n) : '—');

async function fetchCards(refs) {
  const out = {};
  let failed = 0;
  for (let i = 0; i < refs.length; i += 50) {
    const r = await fetch(`/api/cards?refs=${encodeURIComponent(refs.slice(i, i + 50).join(','))}`);
    if (!r.ok) throw new Error('api');
    const d = await r.json();
    failed += d.failed || 0;
    for (const c of d.cards) out[`${c.lang}:${c.id}`] = c;
  }
  return { cards: out, failed };
}

export default function Classeurs() {
  const [s, setS] = useState(B.emptyState());
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState(null);
  const [newName, setNewName] = useState('');
  const [info, setInfo] = useState({ cards: {}, failed: 0, status: 'idle' });
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null);

  useEffect(() => { const st = B.loadState(); setS(st); setSel(st.binders[0]?.id || null); setReady(true); }, []);
  useEffect(() => { if (ready && !B.saveState(s)) setMsg('Impossible d’enregistrer : le stockage du navigateur est bloqué.'); }, [s, ready]);

  const binder = s.binders.find((b) => b.id === sel) || null;
  const refKey = binder ? binder.cards.map(B.cardKey).sort().join(',') : '';

  useEffect(() => {
    if (!refKey) { setInfo({ cards: {}, failed: 0, status: 'idle' }); return; }
    let alive = true;
    setInfo((i) => ({ ...i, status: 'loading' }));
    fetchCards(refKey.split(','))
      .then((r) => alive && setInfo({ ...r, status: 'done' }))
      .catch(() => alive && setInfo({ cards: {}, failed: 0, status: 'error' }));
    return () => { alive = false; };
  }, [refKey]);

  const totals = useMemo(() => {
    if (!binder) return { value: 0, count: 0, unpriced: 0 };
    let value = 0, count = 0, unpriced = 0;
    for (const c of binder.cards) {
      count += c.qty;
      const t = info.cards[B.cardKey(c)]?.pricing?.trend;
      if (typeof t === 'number') value += t * c.qty; else unpriced += 1;
    }
    return { value, count, unpriced };
  }, [binder, info.cards]);

  function create(e) {
    e.preventDefault();
    const id = B.newId();
    const next = B.createBinder(s, newName, id);
    if (next === s) { setMsg('Donnez un nom au classeur (40 caractères maximum, 50 classeurs au plus).'); return; }
    setS(next); setSel(id); setNewName(''); setMsg('');
  }
  function remove(id) {
    if (!window.confirm('Supprimer ce classeur et toutes ses cartes ?')) return;
    const next = B.deleteBinder(s, id);
    setS(next); setSel(next.binders[0]?.id || null);
  }
  function rename() {
    const n = window.prompt('Nouveau nom du classeur', binder.name);
    if (n !== null) setS(B.renameBinder(s, binder.id, n));
  }
  function exportJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'mes-classeurs.json' });
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }
  async function importJson(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 2_000_000) throw new Error('size');
      const next = B.sanitize(JSON.parse(await f.text()));
      if (!next.binders.length) throw new Error('empty');
      if (!window.confirm(`Remplacer vos classeurs actuels par les ${next.binders.length} classeur(s) du fichier ?`)) return;
      setS(next); setSel(next.binders[0].id); setMsg('Classeurs importés.');
    } catch { setMsg('Fichier non reconnu : choisissez une sauvegarde exportée depuis ce site.'); }
  }

  if (!ready) return <div className="wrap"><p className="note">Chargement…</p></div>;

  return (
    <div className="wrap">
      <h1>Mes classeurs</h1>
      <p className="lead">Vos classeurs sont enregistrés dans ce navigateur uniquement. Exportez-les pour en garder une copie ou les changer d’appareil.</p>
      {msg && <p className="note" role="status">{msg}</p>}

      <div className="binders">
        <aside>
          <ul className="blist">
            {s.binders.map((b) => (
              <li key={b.id}>
                <button type="button" className={b.id === sel ? 'bitem on' : 'bitem'} onClick={() => setSel(b.id)} aria-pressed={b.id === sel}>
                  <span>{b.name}</span><span className="tid">{b.cards.reduce((n, c) => n + c.qty, 0)} carte(s)</span>
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={create} className="newbinder">
            <label htmlFor="nb" className="sr">Nom du nouveau classeur</label>
            <input id="nb" type="text" value={newName} maxLength={40} placeholder="Nouveau classeur" onChange={(e) => setNewName(e.target.value)} />
            <button type="submit" className="btn">Créer</button>
          </form>
          <div className="io">
            <button type="button" className="btn btn-ghost" onClick={exportJson} disabled={!s.binders.length}>Exporter</button>
            <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>Importer</button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={importJson} hidden />
          </div>
        </aside>

        <section>
          {!binder && <p className="note">Créez votre premier classeur, ou <Link href="/">cherchez une carte</Link> et ajoutez-la depuis sa fiche.</p>}
          {binder && (
            <>
              <div className="bhead">
                <h2>{binder.name}</h2>
                <button type="button" className="btn btn-ghost" onClick={rename}>Renommer</button>
                <button type="button" className="btn btn-ghost" onClick={() => remove(binder.id)}>Supprimer</button>
              </div>
              {binder.cards.length === 0 && <p className="note">Ce classeur est vide. <Link href="/">Cherchez une carte</Link> pour l’ajouter.</p>}
              {info.status === 'loading' && <p className="note">Chargement des prix…</p>}
              {info.status === 'error' && <p className="note err" role="alert">Impossible de charger les prix. Réessayez dans un instant.</p>}
              {info.failed > 0 && <p className="note err">{info.failed} carte(s) n’ont pas pu être chargées.</p>}
              <ul className="rows">
                {binder.cards.map((c) => {
                  const k = B.cardKey(c), card = info.cards[k], t = card?.pricing?.trend;
                  return (
                    <li key={k} className="brow">
                      <Link href={`/card/${encodeURIComponent(c.id)}`} className="rowmain" onClick={() => { document.cookie = `lang=${c.lang}; path=/; max-age=31536000; SameSite=Lax`; }}>
                        {card?.imageLow ? <img src={card.imageLow} alt="" width="56" height="78" loading="lazy" /> : <span className="noimg sm" />}
                        <span><strong>{card?.name || c.id}</strong><br /><span className="tid"><Flag code={c.lang} width={18} /> {c.id}</span></span>
                      </Link>
                      <span className="qty">
                        <button type="button" className="qbtn" aria-label="Retirer un exemplaire" onClick={() => setS(B.setQty(s, binder.id, k, c.qty - 1))}>−</button>
                        <span aria-label={`${c.qty} exemplaire(s)`}>{c.qty}</span>
                        <button type="button" className="qbtn" aria-label="Ajouter un exemplaire" onClick={() => setS(B.setQty(s, binder.id, k, c.qty + 1))}>+</button>
                      </span>
                      <span className="price">{eur(typeof t === 'number' ? t * c.qty : undefined)}</span>
                    </li>
                  );
                })}
              </ul>
              {binder.cards.length > 0 && (
                <p className="total">
                  {totals.count} carte(s), valeur estimée : <strong>{eur(totals.value)}</strong>
                  {totals.unpriced > 0 && <span className="note"> ({totals.unpriced} référence(s) sans prix non comptée(s))</span>}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
