const W = 560, H = 190, PX = 36, PT = 28, PB = 34;

const eur = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);

export default function PriceChart({ pricing }) {
  const raw = [
    ['30 jours', pricing?.avg30],
    ['7 jours', pricing?.avg7],
    ['24 h', pricing?.avg1],
    ['Tendance', pricing?.trend],
  ];
  const pts = raw.filter(([, v]) => typeof v === 'number' && Number.isFinite(v));
  if (pts.length < 2) return null;

  const vals = pts.map(([, v]) => v);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i) => PX + (i * (W - 2 * PX)) / (pts.length - 1);
  const y = (v) => PT + (1 - (v - min) / span) * (H - PT - PB);
  const path = pts.map(([, v], i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const desc = pts.map(([l, v]) => `${l} : ${eur(v)}`).join(', ');

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Évolution du prix moyen. ${desc}`}>
        <line x1={PX} x2={W - PX} y1={H - PB + 6} y2={H - PB + 6} className="axis" />
        <path d={path} className="line" fill="none" />
        {pts.map(([label, v], i) => (
          <g key={label}>
            <circle cx={x(i)} cy={y(v)} r="4.5" className="dot" />
            <text x={x(i)} y={y(v) - 11} textAnchor="middle" className="val">{eur(v)}</text>
            <text x={x(i)} y={H - 10} textAnchor="middle" className="lab">{label}</text>
          </g>
        ))}
      </svg>
      <figcaption>Prix moyens Cardmarket sur des périodes de plus en plus courtes. Ce n’est pas un historique jour par jour.</figcaption>
    </figure>
  );
}
