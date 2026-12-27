import { route, ok, readJson } from '../../../lib/http.js';
import { createCustomAlbum } from '../../../lib/collection.js';

export const dynamic = 'force-dynamic';
export const POST = route(async ({ req, user }) => ok(await createCustomAlbum(user.id, (await readJson(req)).name)));
