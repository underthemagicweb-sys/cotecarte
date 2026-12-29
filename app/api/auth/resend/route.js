import { route, ok, fail } from '../../../../lib/http.js';
import { sendVerification, rateLimit } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ user }) => {
  if (user.verified) return ok({ ok: true, already: true });
  await rateLimit(`resend:${user.id}`, 5, 3600);
  const r = await sendVerification({ id: user.id, email: user.email });
  if (!r.sent) return fail(503, 'L\'e-mail n\'a pas pu être envoyé pour le moment. Réessayez dans quelques minutes ; si le problème persiste, contactez-nous.');
  return ok({ ok: true });
});
