import { route, ok, readJson } from '../../../../../lib/http.js';
import { addMessage } from '../../../../../lib/market.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req, user, params }) => { await addMessage(user.id, params.id, (await readJson(req)).body); return ok({ ok: true }); }, { verified: true });
