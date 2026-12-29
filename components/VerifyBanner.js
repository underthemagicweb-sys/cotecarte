'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/client.js';

export default function VerifyBanner({ email }) {
  const [msg, setMsg] = useState({ ok: true, text: '' });
  const [busy, setBusy] = useState(false);
  async function resend() {
    setBusy(true);
    const r = await api('POST', '/api/auth/resend');
    setBusy(false);
    setMsg({ ok: r.ok, text: r.ok ? `E-mail envoyé à ${email}. Pensez à regarder vos courriers indésirables.` : r.error });
  }
  return (
    <div className="banner" role="status">
      <span>Confirmez votre adresse <strong>{email}</strong> pour vendre et échanger vos cartes.</span>
      <button type="button" className="btn btn-sm" onClick={resend} disabled={busy}>{busy ? 'Envoi…' : 'Renvoyer l’e-mail'}</button>
      <Link href="/compte" className="bannerlink">Mon compte</Link>
      {msg.text && <span className={msg.ok ? 'bannermsg' : 'bannermsg err'}>{msg.text}</span>}
    </div>
  );
}
