import { CONDITION_LABELS, conditionDesc } from '../lib/conditions.js';
export default function Cond({ code }) {
  return <abbr className="cond" title={`${CONDITION_LABELS[code] || code} : ${conditionDesc(code)}`}>{code}</abbr>;
}
