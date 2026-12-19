import { NextResponse } from 'next/server';
import { getCard, isValidId } from '../../../lib/tcgdex.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const raw = new URL(req.url).searchParams.get('ids') || '';
  const ids = [...new Set(raw.split(',').filter(isValidId))].slice(0, 30);
  if (ids.length === 0) return NextResponse.json({ cards: [] });
  const results = await Promise.allSettled(ids.map((id) => getCard(id)));
  const cards = results
    .filter((r) => r.status === 'fulfilled' && r.value)
    .map((r) => r.value);
  const failed = results.filter((r) => r.status === 'rejected').length;
  return NextResponse.json({ cards, failed });
}
