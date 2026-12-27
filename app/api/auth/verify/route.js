import { route, ok, readJson } from '../../../../lib/http.js';
import { verifyEmail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req }) => { await verifyEmail((await readJson(req)).token); return ok({ ok: true }); }, { auth: false });
