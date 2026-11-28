// Digital Online Store BD - Cloudflare Pages Functions Live API (/api/db)
let fallbackPagesDb = null;

export async function onRequest(context) {
  const { request, env } = context;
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
      const raw = kv ? await kv.get('dosb_main_db') : fallbackPagesDb;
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
        fallbackPagesDb = serialized;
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
