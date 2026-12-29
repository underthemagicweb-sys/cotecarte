import Link from 'next/link';
import { Icon } from './Icons.js';

export default function Onboarding({ verified, stats }) {
  const steps = [
    { done: true, label: 'Créer votre compte' },
    { done: verified, label: 'Confirmer votre adresse e-mail', hint: 'Indispensable pour vendre et échanger.', href: '/compte', cta: 'Voir mon compte' },
    { done: stats.cards > 0, label: 'Ajouter votre première carte', hint: 'Cherchez-la ci-dessus, ouvrez sa fiche, puis « Ajouter à ma collection ». Son album se crée tout seul.' },
    { done: stats.listings + stats.offers > 0, label: 'Publier une annonce ou répondre à une annonce', hint: 'Vendez vos doubles, ou échangez pour compléter vos albums.', href: '/marche', cta: 'Ouvrir le marché' },
  ];
  const left = steps.filter((s) => !s.done).length;
  if (left === 0) return null;
  const next = steps.findIndex((s) => !s.done);
  return (
    <section className="onboard" aria-label="Premiers pas">
      <h2>Premiers pas <span className="tid">{steps.length - left} / {steps.length}</span></h2>
      <ol>
        {steps.map((s, i) => (
          <li key={s.label} className={s.done ? 'done' : i === next ? 'next' : ''}>
            <span className="stepdot">{s.done ? <Icon.check /> : i + 1}</span>
            <span><strong>{s.label}</strong>{!s.done && s.hint && <><br /><span className="tid">{s.hint}</span></>}{!s.done && s.href && <> <Link href={s.href}>{s.cta}</Link></>}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
