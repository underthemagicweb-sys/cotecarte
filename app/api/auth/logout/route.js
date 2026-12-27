import { cookies } from 'next/headers';
import { route, ok } from '../../../../lib/http.js';
import { destroySession } from '../../../../lib/auth.js';
import { COOKIE } from '../../../../lib/session.js';

export const dynamic = 'force-dynamic';
export const POST = route(async () => {
  const t = cookies().get(COOKIE)?.value;
  if (t) await destroySession(t);
  cookies().delete(COOKIE);
  return ok({ ok: true });
}, { auth: false });
