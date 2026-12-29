'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '../lib/client.js';

export default function CollectionPanel({ id, lang, owned, albums }) {
  const router = useRouter();
  const [albumId, setAlbumId] = useState('');
  const [msg, setMsg] = useState({ ok: true, text: '' });
  async function add() {
    const r = await api('POST', '/api/collection', { id, lang, albumId: albumId || null });
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    setMsg({ ok: true, text: `Ajoutée : ${r.data.qty} exemplaire(s) dans l’album « ${r.data.album.name} ».` });
    router.refresh();
  }
  return (
    <div className="addbinder">
      <button type="button" className="btn btn-gold" onClick={add}>{owned ? 'Ajouter un exemplaire' : 'Ajouter à ma collection'}</button>
      {albums.length > 0 && (
        <label className="inlinelabel">aussi dans l’album personnalisé
          <select value={albumId} onChange={(e) => setAlbumId(e.target.value)}>
            <option value="">— aucun —</option>
            {albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      )}
      {owned > 0 && <span className="note">Vous en possédez {owned}. <Link href="/albums">Mes albums</Link></span>}
      {msg.text && <p className={msg.ok ? 'note' : 'note err'} role="status">{msg.text}</p>}
    </div>
  );
}
