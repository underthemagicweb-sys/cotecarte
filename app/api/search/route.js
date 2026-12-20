import { NextResponse } from 'next/server';
import { searchCards } from '../../../lib/tcgdex.js';
import { isLang } from '../../../lib/langs.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const q = sp.get('q') || '';
  const lang = sp.get('lang') || '';
  const page = sp.get('page') || '1';
  if (!isLang(lang)) return NextResponse.json({ error: 'Langue non prise en charge.' }, { status: 400 });
  if (q.trim().length < 2 || q.length > 60) {
    return NextResponse.json({ error: 'Saisissez entre 2 et 60 caractères.' }, { status: 400 });
  }
  try {
    return NextResponse.json(await searchCards(q, lang, page));
  } catch {
    return NextResponse.json({ error: 'Le service de prix ne répond pas. Réessayez dans un instant.' }, { status: 502 });
  }
}
