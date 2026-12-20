import { cookies } from 'next/headers';
import { DEFAULT_LANG, isLang } from './langs.js';

// Langue choisie par l'utilisateur (cookie fonctionnel "lang").
export function resolveLang() {
  const v = cookies().get('lang')?.value;
  return isLang(v) ? v : DEFAULT_LANG;
}
