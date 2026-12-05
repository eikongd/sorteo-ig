// Cloudflare Worker: recibe el link de una publicación y devuelve los comentarios.
// El token de Apify vive acá como secreto; los usuarios de la web nunca lo ven.
const POST_RE = /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+/i;
const MAX_LIMIT = 2000;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': allowed === '*' ? '*' : allowed,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
    if (allowed !== '*' && origin !== allowed) return json({ error: 'Origen no permitido' }, 403);
    if (!env.APIFY_TOKEN) return json({ error: 'Falta configurar APIFY_TOKEN en el Worker' }, 500);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
    const url = String(body.url || '').trim();
    if (!POST_RE.test(url)) return json({ error: 'Link de Instagram no válido' }, 400);
    const limit = Math.min(Math.max(parseInt(body.limit, 10) || 1000, 10), MAX_LIMIT);

    const actor = (env.APIFY_ACTOR || 'apify/instagram-comment-scraper').replace('/', '~');
    const api = `https://api.apify.com/v2/acts/${encodeURIComponent(actor)}/run-sync-get-dataset-items?token=${encodeURIComponent(env.APIFY_TOKEN)}`;
    let r;
    try {
      r = await fetch(api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directUrls: [url], resultsLimit: limit, includeNestedComments: false })
      });
    } catch {
      return json({ error: 'No se pudo contactar con Apify' }, 502);
    }
    if (r.status === 408) return json({ error: 'La publicación tiene demasiados comentarios para leerla de una vez.' }, 504);
    if (!r.ok) return json({ error: 'Apify respondió HTTP ' + r.status }, 502);
    const data = await r.json().catch(() => null);
    if (!Array.isArray(data)) return json({ error: 'Respuesta inesperada de Apify' }, 502);

    return json({
      comments: data.filter(x => x && x.ownerUsername).map(x => ({
        username: x.ownerUsername, text: x.text || '', pic: x.ownerProfilePicUrl || ''
      }))
    });
  }
};
