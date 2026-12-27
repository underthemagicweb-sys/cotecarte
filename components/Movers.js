import Link from 'next/link';
import { getMovers } from '../lib/home-data.js';

const eur = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
const pctFmt = (n) => `${n > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n)} %`;

function List({ rows, lang, buy }) {
  return (
    <ol className="mlist">
      {rows.map((r) => (
        <li key={r.key}>
          <Link href={`/card/${encodeURIComponent(r.key.slice(lang.length + 1))}?lang=${lang}`} className="mrow">
            {r.image ? <img src={`${r.image}/low.webp`} alt="" width="48" height="67" loading="lazy" /> : <span className="noimg sm" />}
            <span className="mname"><strong>{r.name}</strong>{r.set && <span className="tid">{r.set}</span>}</span>
            <span className="mprice">
              <strong>{eur(r.price)}</strong>
              <span className={buy ? 'delta down' : 'delta up'}>{pctFmt(r.pct)}</span>
              {buy && <span className="buy">Achat recommandé</span>}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export default async function Movers({ lang }) {
  let data;
  try { data = await getMovers(lang); } catch { data = { status: 'error' }; }

  if (data.status !== 'ok') {
    return (
      <section className="movers-empty">
        <h2>Hausses et baisses de prix</h2>
        <p className="note">
          {data.status === 'error'
            ? 'Le classement est momentanément indisponible.'
            : 'Le classement apparaîtra dès que l’historique des prix sera constitué (relevé quotidien).'}
        </p>
      </section>
    );
  }
  const period = `${data.periodDays} derniers jours`;
  return (
    <section>
      <p className="note">
        Variation du prix tendance Cardmarket sur les {period}, cartes à partir de 2 € uniquement.
        {data.approx && ' Historique encore court : comparaison avec la moyenne 7 jours en attendant.'}
      </p>
      <div className="movers">
        <div>
          <h2>Plus fortes hausses</h2>
          {data.up.length ? <List rows={data.up} lang={lang} /> : <p className="note">Aucune hausse notable.</p>}
        </div>
        <div>
          <h2>Plus fortes baisses</h2>
          {data.down.length ? <List rows={data.down} lang={lang} buy /> : <p className="note">Aucune baisse notable.</p>}
          <p className="note">Une baisse peut aussi venir d’une réimpression ou d’un excès d’offre : « achat recommandé » n’est pas une garantie de remontée.</p>
        </div>
      </div>
    </section>
  );
}
