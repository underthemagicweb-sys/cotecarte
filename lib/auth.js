import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { query, tx } from './db.js';
import { HttpError } from './http-error.js';
import { sendMail, appUrl } from './mail.js';

export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const newToken = () => crypto.randomBytes(32).toString('base64url');
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const NAME_RE = /^[\p{L}\p{N}_.-]{3,24}$/u;
const SESSION_DAYS = 30;
// Hash factice pour que la durée de réponse ne révèle pas si l'e-mail existe.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

export function validateCredentials({ email, password, displayName }, { needName = true } = {}) {
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim()) || email.length > 254) return 'Adresse e-mail invalide.';
  if (typeof password !== 'string' || password.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
  if (Buffer.byteLength(password) > 72) return 'Le mot de passe est trop long (72 octets au maximum).';
  if (needName && (typeof displayName !== 'string' || !NAME_RE.test(displayName.trim()))) return 'Pseudo : 3 à 24 caractères (lettres, chiffres, _ . -).';
  return null;
}

/** Limiteur de débit en base : fonctionne sur plusieurs instances serverless. */
export async function rateLimit(key, max, windowSec) {
  const r = await query(
    `INSERT INTO rate_limits(key, window_start, count) VALUES ($1, now(), 1)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2::int) THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2::int) THEN now() ELSE rate_limits.window_start END
     RETURNING count`,
    [key, windowSec]
  );
  if (r.rows[0].count > max) throw new HttpError(429, 'Trop de tentatives. Réessayez dans quelques minutes.');
}

export async function createSession(userId) {
  const token = newToken();
  await query(`INSERT INTO sessions(token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3::int))`, [sha(token), userId, SESSION_DAYS]);
  return { token, maxAge: SESSION_DAYS * 86400 };
}
export const destroySession = (token) => query('DELETE FROM sessions WHERE token_hash = $1', [sha(token)]);

export async function userFromSession(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  const r = await query(
    `SELECT u.id, u.email, u.display_name, u.email_verified_at IS NOT NULL AS verified
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha(token)]
  );
  const u = r.rows[0];
  return u ? { id: u.id, email: u.email, displayName: u.display_name, verified: u.verified } : null;
}

async function issueToken(userId, purpose, hours) {
  const token = newToken();
  await query(`INSERT INTO auth_tokens(token_hash, user_id, purpose, expires_at) VALUES ($1, $2, $3, now() + make_interval(hours => $4::int))`, [sha(token), userId, purpose, hours]);
  return token;
}

/** Renvoie { sent, reason } : l'échec d'envoi est journalisé (visible dans les logs Vercel) et remonté à l'appelant. */
export async function sendVerification(user) {
  const token = await issueToken(user.id, 'verify', 48);
  try {
    const sent = await sendMail({ to: user.email, subject: 'Confirmez votre adresse e-mail', text: `Bienvenue !\n\nConfirmez votre adresse pour pouvoir vendre et échanger vos cartes :\n${appUrl()}/verification?token=${token}\n\nCe lien est valable 48 heures. Si vous n'êtes pas à l'origine de cette inscription, ignorez ce message.` });
    return { sent, reason: sent ? null : 'not-configured' };
  } catch (e) {
    console.error('[mail] confirmation non envoyée :', e.message);
    return { sent: false, reason: 'provider-error' };
  }
}

export async function register({ email, password, displayName }, ip = 'x') {
  const err = validateCredentials({ email, password, displayName });
  if (err) throw new HttpError(400, err);
  await rateLimit(`register:${ip}`, 10, 3600);
  const hash = await bcrypt.hash(password, 11);
  let row;
  try {
    row = (await query(`INSERT INTO users(email, password_hash, display_name) VALUES ($1, $2, $3) RETURNING id, email`, [email.trim(), hash, displayName.trim()])).rows[0];
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'Cet e-mail ou ce pseudo est déjà utilisé.');
    throw e;
  }
  const mail = await sendVerification(row);
  return { id: row.id, mailSent: mail.sent };
}

export async function login({ email, password }, ip = 'x') {
  if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200) throw new HttpError(400, 'E-mail ou mot de passe incorrect.');
  const mail = email.trim().toLowerCase();
  await rateLimit(`login:ip:${ip}`, 40, 900);
  await rateLimit(`login:mail:${mail}`, 8, 900);
  const r = await query('SELECT id, password_hash FROM users WHERE lower(email) = $1', [mail]);
  const u = r.rows[0];
  const good = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !good) throw new HttpError(401, 'E-mail ou mot de passe incorrect.');
  return u.id;
}

export async function verifyEmail(token) {
  const r = await query(
    `UPDATE auth_tokens SET used_at = now() WHERE token_hash = $1 AND purpose = 'verify' AND used_at IS NULL AND expires_at > now() RETURNING user_id`,
    [sha(String(token || ''))]
  );
  if (!r.rowCount) throw new HttpError(400, 'Lien invalide ou expiré.');
  await query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1', [r.rows[0].user_id]);
}

export async function forgotPassword(email, ip = 'x') {
  if (typeof email !== 'string') return;
  await rateLimit(`forgot:ip:${ip}`, 10, 3600);
  const u = (await query('SELECT id, email FROM users WHERE lower(email) = $1', [email.trim().toLowerCase()])).rows[0];
  if (!u) return; // même réponse dans tous les cas : pas d'énumération des comptes
  const token = await issueToken(u.id, 'reset', 1);
  try {
    await sendMail({ to: u.email, subject: 'Réinitialisation de votre mot de passe', text: `Pour choisir un nouveau mot de passe :\n${appUrl()}/reinitialiser?token=${token}\n\nCe lien est valable 1 heure. Si vous n'avez rien demandé, ignorez ce message.` });
  } catch (e) { console.error('envoi du mail de réinitialisation impossible', e.message); }
}

export async function resetPassword(token, password) {
  const err = validateCredentials({ email: 'a@b.cc', password }, { needName: false });
  if (err && !err.startsWith('Adresse')) throw new HttpError(400, err);
  const hash = await bcrypt.hash(password, 11);
  await tx(async (c) => {
    const r = await c.query(
      `UPDATE auth_tokens SET used_at = now() WHERE token_hash = $1 AND purpose = 'reset' AND used_at IS NULL AND expires_at > now() RETURNING user_id`,
      [sha(String(token || ''))]
    );
    if (!r.rowCount) throw new HttpError(400, 'Lien invalide ou expiré.');
    await c.query('UPDATE users SET password_hash = $2 WHERE id = $1', [r.rows[0].user_id, hash]);
    await c.query('DELETE FROM sessions WHERE user_id = $1', [r.rows[0].user_id]); // déconnecte tous les appareils
  });
}

export async function deleteAccount(userId, password) {
  const u = (await query('SELECT password_hash FROM users WHERE id = $1', [userId])).rows[0];
  if (!u || !(await bcrypt.compare(String(password || ''), u.password_hash))) throw new HttpError(403, 'Mot de passe incorrect.');
  await query('DELETE FROM users WHERE id = $1', [userId]); // supprime en cascade collection, annonces, offres, messages
}
