import { route, ok } from '../../../../lib/http.js';
import { cancelListing } from '../../../../lib/market.js';

export const dynamic = 'force-dynamic';
export const DELETE = route(async ({ user, params }) => { await cancelListing(user.id, params.id); return ok({ ok: true }); });
