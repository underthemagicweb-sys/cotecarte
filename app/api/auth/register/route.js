import { cookies } from 'next/headers';
import { route, ok, readJson, clientIp } from '../../../../lib/http.js';
import { register, createSession } from '../../../../lib/auth.js';
import { COOKIE, cookieOptions } from '../../../../lib/session.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req }) => {
  const b = await readJson(req);
  const { id, mailSent } = await register({ email: b.email, password: b.password, displayName: b.displayName }, clientIp(req));
  const s = await createSession(id);
  cookies().set(COOKIE, s.token, cookieOptions(s.maxAge));
  return ok({ ok: true, mailSent });
}, { auth: false });
