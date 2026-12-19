'use client';
import { useEffect, useState } from 'react';

const KEY = 'cotecarte:suivi:v1';

export function readWatchlist() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export function writeWatchlist(ids) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); return true; } catch { return false; }
}

export default function WatchButton({ id }) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { setOn(readWatchlist().includes(id)); setReady(true); }, [id]);

  function toggle() {
    const list = readWatchlist();
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id].slice(-30);
    if (writeWatchlist(next)) { setOn(next.includes(id)); setFailed(false); } else setFailed(true);
  }

  return (
    <div>
      <button type="button" className={on ? 'btn btn-on' : 'btn'} onClick={toggle} disabled={!ready} aria-pressed={on}>
        {on ? 'Retirer du suivi' : 'Suivre cette carte'}
      </button>
      {failed && <p className="note" role="alert">Impossible d’enregistrer : le stockage du navigateur est bloqué.</p>}
    </div>
  );
}
