import { route, ok, readJson, str, int, priceToCents } from '../../../lib/http.js';
import { createListing } from '../../../lib/market.js';
import { getCard } from '../../../lib/tcgdex.js';
import { isLang } from '../../../lib/langs.js';
import { isValidId } from '../../../lib/ids.js';
import { HttpError } from '../../../lib/http-error.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req, user }) => {
  const b = await readJson(req);
  if (!isLang(b.lang) || !isValidId(b.id)) throw new HttpError(400, 'Carte ou langue invalide.');
  const hasPrice = !(b.price === '' || b.price == null);
  const priceCents = hasPrice ? priceToCents(b.price) : null;
  // Valeur Cardmarket au moment de la mise en vente, pour afficher l'écart avec le prix demandé.
  const trend = (await getCard(b.id, b.lang).catch(() => null))?.pricing?.trend;
  const id = await createListing(user.id, {
    lang: b.lang, cardId: b.id, condition: String(b.condition), qty: int(b.qty, { min: 1, max: 99, label: 'Quantité' }),
    priceCents, acceptsTrade: !!b.acceptsTrade, note: str(b.note ?? '', { max: 300, label: 'Note' }) || null,
    refCents: typeof trend === 'number' ? Math.round(trend * 100) : null,
  });
  return ok({ id });
}, { verified: true });
