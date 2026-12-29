import InfoTip from './InfoTip.js';
import { CONDITIONS_INFO } from '../lib/conditions.js';

export default function ConditionHelp() {
  return (
    <InfoTip label="Comprendre les états des cartes">
      <strong>État de la carte</strong>
      <dl className="conddl">
        {CONDITIONS_INFO.map((c) => (<div key={c.code}><dt><span className="condcode">{c.code}</span> {c.label}</dt><dd>{c.desc}</dd></div>))}
      </dl>
      <span className="tid">Échelle de Cardmarket. En cas de doute, choisissez l’état inférieur et décrivez les défauts dans la note.</span>
    </InfoTip>
  );
}
