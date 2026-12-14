// R2 streaming media proxy with HTTP Range support for Smart TV & iPhone video scrubbing.
import { presignR2, cleanKey } from '@/lib/studio/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  pdf: 'application/pdf',
  json: 'application/json',
};

async function proxy(req, context, method) {
  const { key } = await context.params;
  const fullKey = cleanKey(Array.isArray(key) ? key.join('/') : key);
  if (
    !fullKey ||
    (!fullKey.startsWith('bsa/orders/') &&
      !fullKey.startsWith('samples/bsa/') &&
      !fullKey.startsWith('bsa/public/'))
  ) {
    return new Response('Not found', { status: 404 });
  }
  let url;
  try {
    url = presignR2(method === 'HEAD' ? 'HEAD' : 'GET', fullKey, 3600);
  } catch (err) {
    console.error('[media] presign failed:', err.message);
    return new Response('Media unavailable', { status: 503 });
  }
  const headers = {};
  const range = req.headers.get('range');
  if (range) headers.Range = range;
  const upstream = await fetch(url, { method: method === 'HEAD' ? 'HEAD' : 'GET', headers });
  if (!upstream.ok && upstream.status !== 206) {
    if (upstream.status === 416) {
      return new Response(null, {
        status: 416,
        headers: { 'content-range': upstream.headers.get('content-range') || '' },
      });
    }
    return new Response('Not found', {
      status: upstream.status === 403 || upstream.status === 404 ? 404 : 502,
    });
  }
  const ext = fullKey.split('.').pop().toLowerCase();
  const out = new Headers();
  const upType = upstream.headers.get('content-type');
  out.set(
    'content-type',
    upType && upType !== 'application/octet-stream' ? upType : TYPES[ext] || 'application/octet-stream'
  );
  for (const h of ['content-length', 'content-range', 'etag', 'last-modified']) {
    const v = upstream.headers.get(h);
    if (v) out.set(h, v);
  }
  out.set('accept-ranges', 'bytes');
  out.set('cache-control', fullKey.startsWith('samples/bsa/') ? 'public, max-age=604800' : 'public, max-age=86400');
  const sp = new URL(req.url).searchParams;
  if (sp.get('download') === '1') {
    const fname = (sp.get('name') || fullKey.split('/').pop()).replace(/[^\w.\- ]/g, '_');
    out.set('content-disposition', `attachment; filename="${fname}"`);
  }
  return new Response(method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers: out,
  });
}

export async function GET(req, context) {
  return proxy(req, context, 'GET');
}

export async function HEAD(req, context) {
  return proxy(req, context, 'HEAD');
}
