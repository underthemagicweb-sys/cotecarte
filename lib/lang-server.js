import { cookies } from 'next/headers';
import { DEFAULT_LANG, isLang } from './langs.js';

// Langue choisie par l'utilisateur (cookie fonctionnel "lang").
export function resolveLang(searchParams) {
  const q = searchParams?.lang;
  if (typeof q === 'string' && isLang(q)) return q; // lien partagé : la langue de la carte prime
  const v = cookies().get('lang')?.value;
  return isLang(v) ? v : DEFAULT_LANG;
}
