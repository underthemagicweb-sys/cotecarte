const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

/**
 * Compare la tendance Cardmarket à la moyenne des 30 derniers jours.
 * Retourne { level: 'high'|'fair'|'low'|'unknown', label, detail, pct }.
 */
export function computeVerdict(p) {
  if (!p || !isNum(p.trend) || !isNum(p.avg30) || p.avg30 <= 0) {
    return {
      level: 'unknown',
      label: 'Données insuffisantes',
      detail: "Pas assez de ventes récentes pour juger le prix de cette carte.",
      pct: null,
    };
  }
  const pct = Math.round((p.trend / p.avg30 - 1) * 100);
  const ratio = p.trend / p.avg30;

  if (p.avg30 < 0.5) {
    return {
      level: 'fair',
      label: 'Prix dans la norme',
      detail: "Carte de très faible valeur : les variations ne sont pas significatives.",
      pct,
    };
  }
  if (ratio >= 1.15) {
    return {
      level: 'high',
      label: 'Prix élevé',
      detail: `${pct} % au-dessus de la moyenne des 30 derniers jours. Mieux vaut attendre.`,
      pct,
    };
  }
  if (ratio <= 0.9) {
    return {
      level: 'low',
      label: 'Bon moment pour acheter',
      detail: `${Math.abs(pct)} % sous la moyenne des 30 derniers jours.`,
      pct,
    };
  }
  const sign = pct > 0 ? '+' : '';
  return {
    level: 'fair',
    label: 'Prix dans la norme',
    detail: `${sign}${pct} % par rapport à la moyenne des 30 derniers jours.`,
    pct,
  };
}
