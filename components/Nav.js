'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icons.js';

const ITEMS = [
  { href: '/', label: 'Rechercher', icon: 'search' },
  { href: '/albums', label: 'Mes albums', icon: 'album' },
  { href: '/marche', label: 'Marché', icon: 'market' },
  { href: '/offres', label: 'Offres', icon: 'swap' },
  { href: '/compte', label: 'Compte', icon: 'user' },
];

export default function Nav({ pending = 0, name = '' }) {
  const path = usePathname() || '/';
  return (
    <nav className="nav" aria-label="Navigation principale">
      {ITEMS.map((it) => {
        const on = it.href === '/' ? path === '/' || path.startsWith('/card') : path.startsWith(it.href);
        const I = Icon[it.icon];
        return (
          <Link key={it.href} href={it.href} className={on ? 'navitem on' : 'navitem'} aria-current={on ? 'page' : undefined} title={it.href === '/compte' ? name : undefined}>
            <span className="navicon"><I />{it.href === '/offres' && pending > 0 && <span className="badge" aria-label={`${pending} offre(s) à traiter`}>{pending}</span>}</span>
            <span className="navlabel">{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
