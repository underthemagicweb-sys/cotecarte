'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '../lib/client.js';

const MODES = {
  login: { title: 'Connexion', submit: 'Se connecter', url: '/api/auth/login', fields: ['email', 'password'] },
  register: { title: 'Créer un compte', submit: 'Créer mon compte', url: '/api/auth/register', fields: ['displayName', 'email', 'password'] },
  forgot: { title: 'Mot de passe oublié', submit: 'Envoyer le lien', url: '/api/auth/forgot', fields: ['email'] },
  reset: { title: 'Nouveau mot de passe', submit: 'Enregistrer', url: '/api/auth/reset', fields: ['password'] },
  verify: { title: 'Confirmation de votre e-mail', url: '/api/auth/verify', fields: [] },
};
const FIELDS = {
  displayName: { label: 'Pseudo (visible par les autres collectionneurs)', type: 'text', auto: 'username', max: 24 },
  email: { label: 'Adresse e-mail', type: 'email', auto: 'email', max: 254 },
  password: { label: 'Mot de passe (10 caractères minimum)', type: 'password', max: 72 },
};
const safeNext = (n) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/');

export default function AuthForm({ mode, next = '/', token = '' }) {
  const cfg = MODES[mode];
  const router = useRouter();
  const [v, setV] = useState({ displayName: '', email: '', password: '' });
  const [state, setState] = useState({ busy: mode === 'verify', error: '', done: '' });

  useEffect(() => {
    if (mode !== 'verify') return;
    api('POST', cfg.url, { token }).then((r) => setState({ busy: false, error: r.ok ? '' : r.error, done: r.ok ? 'Votre adresse e-mail est confirmée. Vous pouvez maintenant vendre et échanger vos cartes.' : '' }));
  }, [mode, token, cfg.url]);

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', done: '' });
    const body = mode === 'reset' ? { token, password: v.password } : v;
    const r = await api('POST', cfg.url, body);
    if (!r.ok) { setState({ busy: false, error: r.error, done: '' }); return; }
    if (mode === 'login' || mode === 'register') { router.replace(safeNext(next)); router.refresh(); return; }
    setState({ busy: false, error: '', done: mode === 'forgot' ? 'Si un compte existe avec cette adresse, un lien de réinitialisation vient d’être envoyé (valable 1 heure).' : 'Mot de passe modifié. Vous pouvez vous connecter.' });
  }

  return (
    <div className="wrap narrow">
      <h1>{cfg.title}</h1>
      {mode === 'login' && <p className="lead">Retrouvez vos albums, vos annonces et vos échanges.</p>}
      {mode === 'register' && <p className="lead">Gratuit, en 30 secondes. Vos cartes se rangent toutes seules par série, et vous voyez ce qu’il vous manque.</p>}
      {mode === 'verify' && state.busy && <p className="note">Vérification en cours…</p>}
      {state.error && <p className="note err" role="alert">{state.error}</p>}
      {state.done && <p className="ok" role="status">{state.done}</p>}
      {mode !== 'verify' && !state.done && (
        <form onSubmit={submit} className="form">
          {cfg.fields.map((f) => (
            <label key={f}>{FIELDS[f].label}
              <input type={FIELDS[f].type} value={v[f]} maxLength={FIELDS[f].max} required
                autoComplete={FIELDS[f].auto || (mode === 'login' ? 'current-password' : 'new-password')}
                onChange={(e) => setV({ ...v, [f]: e.target.value })} />
            </label>
          ))}
          <button type="submit" className="btn btn-gold" disabled={state.busy}>{state.busy ? 'Patientez…' : cfg.submit}</button>
        </form>
      )}
      <p className="note links">
        {mode === 'login' && <><Link href="/inscription">Créer un compte</Link> · <Link href="/mot-de-passe-oublie">Mot de passe oublié</Link></>}
        {mode === 'register' && <>Déjà inscrit ? <Link href="/connexion">Se connecter</Link></>}
        {(mode === 'forgot' || mode === 'reset' || mode === 'verify' || state.done) && <Link href="/connexion">Retour à la connexion</Link>}
      </p>
      {mode === 'register' && <p className="note">En créant un compte, vous acceptez les <Link href="/legal">conditions et la politique de confidentialité</Link>.</p>}
    </div>
  );
}
