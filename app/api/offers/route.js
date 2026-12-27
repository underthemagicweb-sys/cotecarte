import { route, ok, readJson, str } from '../../../lib/http.js';
import { createOffer } from '../../../lib/market.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req, user }) => {
  const b = await readJson(req);
  const id = await createOffer(user.id, {
    listingId: String(b.listingId), kind: String(b.kind), giveLang: b.giveLang ? String(b.giveLang) : null,
    giveCardId: b.giveId ? String(b.giveId) : null, note: str(b.note ?? '', { max: 300, label: 'Message' }) || null,
  });
  return ok({ id });
}, { verified: true });
