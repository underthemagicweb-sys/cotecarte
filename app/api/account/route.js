import { cookies } from 'next/headers';
import { route, ok, readJson } from '../../../lib/http.js';
import { deleteAccount } from '../../../lib/auth.js';
import { COOKIE } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';
export const DELETE = route(async ({ req, user }) => {
  await deleteAccount(user.id, (await readJson(req)).password);
  cookies().delete(COOKIE);
  return ok({ ok: true });
});
