import { route, ok, readJson } from '../../../../../lib/http.js';
import { addToCustomAlbum, removeFromCustomAlbum } from '../../../../../lib/collection.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req, user, params }) => { const b = await readJson(req); await addToCustomAlbum(user.id, params.id, String(b.lang), String(b.id)); return ok({ ok: true }); });
export const DELETE = route(async ({ req, user, params }) => { const b = await readJson(req); await removeFromCustomAlbum(user.id, params.id, String(b.lang), String(b.id)); return ok({ ok: true }); });
