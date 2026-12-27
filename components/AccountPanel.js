'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/client.js';

export default function AccountPanel({ verified }) {
  const router = useRouter();
  const [msg, setMsg] = useState({ ok: true, text: '' });
  const [pw, setPw] = useState('');
  async function resend() { const r = await api('POST', '/api/auth/resend'); setMsg({ ok: r.ok, text: r.ok ? 'E-mail de confirmation envoyé.' : r.error }); }
  async function logout() { await api('POST', '/api/auth/logout'); router.replace('/connexion'); router.refresh(); }
  async function del(e) {
    e.preventDefault();
    if (!window.confirm('Supprimer définitivement votre compte, votre collection, vos annonces et vos offres ?')) return;
    const r = await api('DELETE', '/api/account', { password: pw });
    if (!r.ok) setMsg({ ok: false, text: r.error }); else { router.replace('/connexion'); router.refresh(); }
  }
  return (
    <div>
      <div className="actions">
        {!verified && <button type="button" className="btn" onClick={resend}>Renvoyer l’e-mail de confirmation</button>}
        <button type="button" className="btn btn-ghost" onClick={logout}>Se déconnecter</button>
      </div>
      <h2 className="subh">Supprimer mon compte</h2>
      <form onSubmit={del} className="inline">
        <label className="sr" htmlFor="pw">Mot de passe</label>
        <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Mot de passe pour confirmer" autoComplete="current-password" required />
        <button type="submit" className="btn btn-danger">Supprimer</button>
      </form>
      {msg.text && <p className={msg.ok ? 'note' : 'note err'} role="status">{msg.text}</p>}
    </div>
  );
}
