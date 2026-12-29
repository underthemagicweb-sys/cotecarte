export default function Gauge({ owned, total, label }) {
  const t = Math.max(total || 0, 0);
  const pct = t ? Math.min(100, Math.round((owned / t) * 100)) : 0;
  const full = t > 0 && owned >= t;
  return (
    <div className="gaugewrap">
      <div className={full ? 'gauge full' : 'gauge'} role="progressbar" aria-valuemin={0} aria-valuemax={t} aria-valuenow={owned} aria-label={label || 'Progression de la collection'}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <span className="gtext"><strong>{owned}</strong> / {t || '?'} cartes{t ? ` · ${pct} %` : ''}{full && <span className="complete">Album complet</span>}</span>
    </div>
  );
}
