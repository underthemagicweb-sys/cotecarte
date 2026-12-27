import { route, ok, readJson } from '../../../../lib/http.js';
import { respondOffer } from '../../../../lib/market.js';

export const dynamic = 'force-dynamic';
export const PATCH = route(async ({ req, user, params }) => ok(await respondOffer(user.id, params.id, String((await readJson(req)).action))), { verified: true });
