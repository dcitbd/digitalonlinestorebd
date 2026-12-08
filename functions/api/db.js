// Digital Online Store BD - Cloudflare Pages Functions API (/api/db)
// Required binding: STORE_DB (Cloudflare KV namespace).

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

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return jsonResponse({ ok: true }, 204);
  }

  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405);
  }

  // Do not fall back to isolate memory: it is temporary and not shared.
  const kv = env && env.STORE_DB;
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') {
    return jsonResponse({
      ok: false,
      storage: 'unconfigured',
      error: 'Cloudflare KV binding "STORE_DB" is missing. Add the KV namespace binding and redeploy.'
    }, 503);
  }

  if (request.method === 'GET') {
    try {
      const raw = await kv.get(DB_KEY);
      if (!raw) {
        return jsonResponse({ ok: true, empty: true, storage: 'kv' });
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

      return jsonResponse({ ok: true, empty: false, storage: 'kv', data });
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
    await kv.put(DB_KEY, serialized, { metadata: { updatedAt } });

    return jsonResponse({ ok: true, storage: 'kv', updatedAt });
  } catch (error) {
    return jsonResponse({
      ok: false,
      storage: 'unavailable',
      error: String(error && error.message ? error.message : error)
    }, 500);
  }
}
