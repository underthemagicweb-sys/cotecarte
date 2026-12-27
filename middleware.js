import { NextResponse } from 'next/server';

// Compte obligatoire : seules les pages de connexion et les mentions légales sont publiques.
// (Contrôle rapide de présence du cookie ; la validité de la session est vérifiée côté serveur à chaque page et appel d'API.)
const PUBLIC = ['/connexion', '/inscription', '/mot-de-passe-oublie', '/reinitialiser', '/verification', '/legal', '/api/auth'];

export function middleware(req) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (req.cookies.get('sid')?.value) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Connexion requise.' }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = '/connexion';
  url.search = '';
  if (pathname !== '/') url.searchParams.set('next', pathname);
  return NextResponse.redirect(url);
}
export const config = { matcher: ['/((?!_next/|favicon.ico).*)'] };
