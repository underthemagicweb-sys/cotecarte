import { route, ok, readJson } from '../../../../lib/http.js';
import { resetPassword } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req }) => { const b = await readJson(req); await resetPassword(b.token, b.password); return ok({ ok: true }); }, { auth: false });
