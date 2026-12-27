import fs from 'node:fs';

// Envoi via Resend (https://resend.com). Sans RESEND_API_KEY : affichage console (développement),
// ou écriture dans MAIL_OUTBOX_FILE (tests).
export async function sendMail({ to, subject, text }) {
  const key = process.env.RESEND_API_KEY;
  if (process.env.MAIL_OUTBOX_FILE) fs.appendFileSync(process.env.MAIL_OUTBOX_FILE, JSON.stringify({ to, subject, text }) + '\n');
  if (!key) { if (!process.env.MAIL_OUTBOX_FILE) console.log(`[mail non envoyé : RESEND_API_KEY absente]\nÀ : ${to}\n${subject}\n${text}`); return false; }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Cotecarte <onboarding@resend.dev>', to: [to], subject, text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`mail ${res.status}`);
  return true;
}

export const appUrl = () =>
  (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, '');
