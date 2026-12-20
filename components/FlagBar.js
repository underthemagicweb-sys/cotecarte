'use client';
import { useRouter } from 'next/navigation';
import { LANGS } from '../lib/langs.js';
import Flag from './Flag.js';

export default function FlagBar({ current }) {
  const router = useRouter();
  function pick(code) {
    if (code === current) return;
    document.cookie = `lang=${code}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }
  return (
    <div className="flags" role="group" aria-label="Langue des cartes">
      {LANGS.map((l) => (
        <button
          key={l.code} type="button" className={l.code === current ? 'flagbtn on' : 'flagbtn'}
          onClick={() => pick(l.code)} aria-pressed={l.code === current} aria-label={l.label} title={l.label}
        >
          <Flag code={l.code} width={28} />
        </button>
      ))}
    </div>
  );
}
