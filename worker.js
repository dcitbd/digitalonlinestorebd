// Digital Online Store BD - Cloudflare Worker + Static Assets Backend
// Shared database is stored in Cloudflare KV (binding name: STORE_DB).

const DB_KEY = 'dosb_main_db';
const MAX_DB_BYTES = 25 * 1024 * 1024; // Cloudflare KV value limit: 25 MiB

function jsonResponse(payload, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'Pragma': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}

function isValidDatabase(data) {
  return !!data &&
    typeof data === 'object' &&
    Array.isArray(data.admins) &&
    Array.isArray(data.customers) &&
    Array.isArray(data.services);
}

async function handleDatabaseApi(request, env) {
  if (request.method === 'OPTIONS') {
    return jsonResponse({ ok: true }, 204);
  }

  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({
      ok: false,
      error: 'Method Not Allowed'
    }, 405);
  }

  // Never use Worker memory as a database. It is temporary and is not shared
  // reliably between browsers, users, or Cloudflare isolates.
  const kv = env && env.STORE_DB;
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') {
    return jsonResponse({
      ok: false,
      storage: 'unconfigured',
      error: 'Cloudflare KV binding "STORE_DB" is missing. Create/bind a KV namespace named STORE_DB and redeploy.'
    }, 503);
  }

  if (request.method === 'GET') {
    try {
      const raw = await kv.get(DB_KEY);

      if (!raw) {
        return jsonResponse({
          ok: true,
          empty: true,
          storage: 'kv'
        });
      }

      let data;
      try {
        data = JSON.parse(raw);
      } catch (_) {
        return jsonResponse({
          ok: false,
          storage: 'kv',
          error: 'Stored database is not valid JSON. No data was changed.'
        }, 500);
      }

      if (!isValidDatabase(data)) {
        return jsonResponse({
          ok: false,
          storage: 'kv',
          error: 'Stored database structure is invalid. No data was changed.'
        }, 500);
      }

      return jsonResponse({
        ok: true,
        empty: false,
        storage: 'kv',
        data
      });
    } catch (error) {
      return jsonResponse({
        ok: false,
        storage: 'unavailable',
        error: String(error && error.message ? error.message : error)
      }, 500);
    }
  }

  try {
    const body = await request.json();
    const payload = body && Object.prototype.hasOwnProperty.call(body, 'data')
      ? body.data
      : body;

    if (!isValidDatabase(payload)) {
      return jsonResponse({
        ok: false,
        error: 'Invalid database payload. Expected admins, customers and services arrays.'
      }, 400);
    }

    const serialized = JSON.stringify(payload);
    const byteLength = new TextEncoder().encode(serialized).byteLength;
    if (byteLength > MAX_DB_BYTES) {
      return jsonResponse({
        ok: false,
        error: 'Database is larger than the Cloudflare KV 25 MiB value limit.'
      }, 413);
    }

    const updatedAt = new Date().toISOString();
    await kv.put(DB_KEY, serialized, {
      metadata: { updatedAt }
    });

    return jsonResponse({
      ok: true,
      storage: 'kv',
      updatedAt
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      storage: 'unavailable',
      error: String(error && error.message ? error.message : error)
    }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/db' || url.pathname === '/api/db/') {
      return handleDatabaseApi(request, env);
    }

    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
};
