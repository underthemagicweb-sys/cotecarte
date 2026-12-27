import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { userFromSession } from './auth.js';

export const COOKIE = 'sid';
export const cookieOptions = (maxAge) => ({
  httpOnly: true, sameSite: 'lax', path: '/', maxAge,
  secure: process.env.NODE_ENV === 'production' && !process.env.INSECURE_COOKIES,
});

export async function currentUser() {
  const t = cookies().get(COOKIE)?.value;
  return t ? userFromSession(t) : null;
}
/** Pour les pages serveur : redirige vers la connexion si non connecté. */
export async function requireUserPage() {
  const u = await currentUser();
  if (!u) redirect('/connexion');
  return u;
}
