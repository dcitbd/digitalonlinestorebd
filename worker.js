// Digital Online Store BD - Cloudflare Worker + Static Assets Live API Backend
let fallbackMemoryDb = null;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/db') {
      const headers = {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      };

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
      }

      const kv = env && env.STORE_DB ? env.STORE_DB : null;

      if (request.method === 'GET') {
        try {
          const raw = kv ? await kv.get('dosb_main_db') : fallbackMemoryDb;
          if (!raw) {
            return new Response(JSON.stringify({
              ok: true,
              empty: true,
              storage: kv ? 'kv' : 'memory'
            }), { status: 200, headers });
          }
          return new Response(JSON.stringify({
            ok: true,
            empty: false,
            storage: kv ? 'kv' : 'memory',
            data: JSON.parse(raw)
          }), { status: 200, headers });
        } catch (err) {
          return new Response(JSON.stringify({ ok: false, error: String(err) }), {
            status: 500,
            headers
          });
        }
      }

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          const payload = body && body.data ? body.data : body;
          const serialized = JSON.stringify(payload);
          if (kv) {
            await kv.put('dosb_main_db', serialized);
          } else {
            fallbackMemoryDb = serialized;
          }
          return new Response(JSON.stringify({
            ok: true,
            storage: kv ? 'kv' : 'memory',
            updatedAt: new Date().toISOString()
          }), { status: 200, headers });
        } catch (err) {
          return new Response(JSON.stringify({ ok: false, error: String(err) }), {
            status: 500,
            headers
          });
        }
      }

      return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
        status: 405,
        headers
      });
    }

    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  }
};
