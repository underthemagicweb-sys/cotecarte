'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '../lib/client.js';

export default function CancelListing({ id }) {
  const router = useRouter();
  const [err, setErr] = useState('');
  async function cancel() {
    if (!window.confirm('Retirer cette annonce ? Les offres en cours seront annulées.')) return;
    const r = await api('DELETE', `/api/listings/${id}`);
    if (!r.ok) setErr(r.error); else router.refresh();
  }
  return <><button type="button" className="linkbtn" onClick={cancel}>Retirer</button>{err && <span className="note err">{err}</span>}</>;
}
