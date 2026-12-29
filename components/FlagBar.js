'use client';
import { useRouter } from 'next/navigation';
import { LANGS, langLabel } from '../lib/langs.js';
import Flag from './Flag.js';

export default function FlagBar({ current }) {
  const router = useRouter();
  function pick(code) {
    document.cookie = `lang=${code}; path=/; max-age=31536000; SameSite=Lax`;
    const u = new URL(window.location.href);
    if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); router.replace(u.pathname + u.search); }
    router.refresh();
  }
  return (
    <div className="flags" role="group" aria-label="Langue des cartes">
      <span className="flagslabel">Cartes en {langLabel(current)}</span>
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
