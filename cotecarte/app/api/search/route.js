import { NextResponse } from 'next/server';
import { searchCards } from '../../../lib/tcgdex.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const q = new URL(req.url).searchParams.get('q') || '';
  if (q.trim().length < 2 || q.length > 60) {
    return NextResponse.json({ error: 'Saisissez entre 2 et 60 caractères.' }, { status: 400 });
  }
  try {
    return NextResponse.json({ cards: await searchCards(q) });
  } catch {
    return NextResponse.json(
      { error: 'Le service de prix ne répond pas. Réessayez dans un instant.' },
      { status: 502 }
    );
  }
}
