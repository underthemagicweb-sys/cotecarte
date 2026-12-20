// Codes de langue acceptés par l'API TCGdex (page « Erreur de langue non valide ») :
// en, fr, es, es-mx, it, pt, pt-br, pt-pt, de, nl, pl, ru, ja, ko, zh-tw, id, th, zh-cn.
// Données absentes pour pt-pt, nl, pl, ru (FAQ TCGdex). `npm run check:api` vérifie chaque langue.
export const LANGS = [
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'de', label: 'Deutsch' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'zh-tw', label: '中文 (繁體)' },
  { code: 'it', label: 'Italiano' },
];
// Variantes testées en plus par `npm run check:api` pour choisir en connaissance de cause.
export const ALTERNATES = ['pt-br', 'zh-cn'];
export const DEFAULT_LANG = 'fr';
export const isLang = (c) => typeof c === 'string' && LANGS.some((l) => l.code === c);
export const langLabel = (c) => LANGS.find((l) => l.code === c)?.label || c;
