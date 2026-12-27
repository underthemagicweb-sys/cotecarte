'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/client.js';

export default function NewAlbum() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  async function create(e) {
    e.preventDefault();
    const r = await api('POST', '/api/albums', { name });
    if (!r.ok) { setErr(r.error); return; }
    router.push(`/albums/${r.data.id}`);
  }
  return (
    <form onSubmit={create} className="inline">
      <label className="sr" htmlFor="alb">Nom de l’album personnalisé</label>
      <input id="alb" type="text" value={name} maxLength={40} placeholder="Nom de mon album (ex. Mes Dracaufeu)" onChange={(e) => setName(e.target.value)} required />
      <button type="submit" className="btn">Créer un album</button>
      {err && <span className="note err" role="alert">{err}</span>}
    </form>
  );
}
