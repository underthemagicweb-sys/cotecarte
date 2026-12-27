import { route, ok } from '../../../../lib/http.js';
import { sendVerification, rateLimit } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ user }) => {
  if (!user.verified) { await rateLimit(`resend:${user.id}`, 3, 3600); await sendVerification({ id: user.id, email: user.email }); }
  return ok({ ok: true });
});
