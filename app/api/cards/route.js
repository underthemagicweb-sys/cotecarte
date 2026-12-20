import { NextResponse } from 'next/server';
import { getCard, isValidId } from '../../../lib/tcgdex.js';
import { isLang } from '../../../lib/langs.js';

export const dynamic = 'force-dynamic';

// ?refs=fr:base1-4,en:base1-58 (50 au maximum)
export async function GET(req) {
  const raw = new URL(req.url).searchParams.get('refs') || '';
  const refs = [...new Set(raw.split(','))]
    .map((r) => { const i = r.indexOf(':'); return { lang: r.slice(0, i), id: r.slice(i + 1) }; })
    .filter((r) => isLang(r.lang) && isValidId(r.id))
    .slice(0, 50);
  if (refs.length === 0) return NextResponse.json({ cards: [], failed: 0 });
  const results = await Promise.allSettled(refs.map((r) => getCard(r.id, r.lang)));
  return NextResponse.json({
    cards: results.filter((r) => r.status === 'fulfilled' && r.value).map((r) => r.value),
    failed: results.filter((r) => r.status === 'rejected').length,
  });
}
