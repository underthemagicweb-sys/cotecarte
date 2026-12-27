import { route, ok, readJson } from '../../../../lib/http.js';
import { renameCustomAlbum, deleteCustomAlbum } from '../../../../lib/collection.js';

export const dynamic = 'force-dynamic';
export const PATCH = route(async ({ req, user, params }) => { await renameCustomAlbum(user.id, params.id, (await readJson(req)).name); return ok({ ok: true }); });
export const DELETE = route(async ({ user, params }) => { await deleteCustomAlbum(user.id, params.id); return ok({ ok: true }); });
