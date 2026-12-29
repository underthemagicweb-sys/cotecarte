'use client';
import { useEffect, useRef, useState } from 'react';

// Petite aide contextuelle : fonctionne au clic et au toucher (pas seulement au survol), se ferme avec Échap.
export default function InfoTip({ label = 'Aide', children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span className="tipwrap" ref={ref}>
      <button type="button" className="tipbtn" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>?</button>
      {open && <span className="tip" role="note">{children}</span>}
    </span>
  );
}
