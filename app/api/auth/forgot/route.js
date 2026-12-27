import { route, ok, readJson, clientIp } from '../../../../lib/http.js';
import { forgotPassword } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';
// Réponse identique que le compte existe ou non.
export const POST = route(async ({ req }) => { await forgotPassword((await readJson(req)).email, clientIp(req)); return ok({ ok: true }); }, { auth: false });
