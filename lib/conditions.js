// États des cartes, sur l'échelle utilisée par Cardmarket (MT à PO).
export const CONDITIONS_INFO = [
  { code: 'MT', label: 'Mint', short: 'Neuve', desc: 'Parfaite, comme à la sortie du booster : aucun défaut, même vue de près.' },
  { code: 'NM', label: 'Near Mint', short: 'Quasi neuve', desc: 'Presque parfaite : au plus une ou deux micro-marques à peine visibles.' },
  { code: 'EX', label: 'Excellent', short: 'Très bon état', desc: 'Légères marques sur les bords ou la surface, aucun pli.' },
  { code: 'GD', label: 'Bon', short: 'Usure visible', desc: 'Bords blanchis, petites rayures ; carte propre et sans pli.' },
  { code: 'LP', label: 'Légèrement jouée', short: 'Usure nette', desc: 'Bords marqués, rayures nettes, éventuellement un léger pli.' },
  { code: 'PL', label: 'Jouée', short: 'Très usée', desc: 'Plis, rayures marquées, bords abîmés : une carte de jeu.' },
  { code: 'PO', label: 'Abîmée', short: 'Très abîmée', desc: 'Gros dommages : pliures importantes, déchirure, tache ou trace d\'eau.' },
];
export const CONDITION_CODES = CONDITIONS_INFO.map((c) => c.code);
export const CONDITION_LABELS = Object.fromEntries(CONDITIONS_INFO.map((c) => [c.code, c.label]));
export const conditionDesc = (code) => CONDITIONS_INFO.find((c) => c.code === code)?.desc || '';
