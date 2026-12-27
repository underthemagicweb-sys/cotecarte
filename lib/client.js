// Appel d'API côté navigateur : renvoie toujours { ok, data | error }.
export async function api(method, url, body) {
  try {
    const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { ok: false, error: data.error || 'Erreur inattendue.', status: res.status };
  } catch { return { ok: false, error: 'Erreur réseau. Vérifiez votre connexion.' }; }
}
export const eur = (cents) => (typeof cents === 'number' ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100) : '—');
