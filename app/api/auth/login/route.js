import { cookies } from 'next/headers';
import { route, ok, readJson, clientIp } from '../../../../lib/http.js';
import { login, createSession } from '../../../../lib/auth.js';
import { COOKIE, cookieOptions } from '../../../../lib/session.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req }) => {
  const b = await readJson(req);
  const id = await login({ email: b.email, password: b.password }, clientIp(req));
  const s = await createSession(id);
  cookies().set(COOKIE, s.token, cookieOptions(s.maxAge));
  return ok({ ok: true });
}, { auth: false });
