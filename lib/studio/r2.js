// Zero-dependency Cloudflare R2 SigV4 client using node:crypto.
import { createHash, createHmac } from 'node:crypto';

const REGION = 'auto';

function bucketName() {
  return process.env.R2_BUCKET || 'ourpetfilm-media';
}

const sha256Hex = (buf) => createHash('sha256').update(buf).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
const enc = (s) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export function cleanKey(key) {
  return String(key || '').replace(/^\/+/, '').replace(/\.\./g, '');
}

export function presignR2(method, rawKey, expiresIn = 3600, extraQuery = {}) {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Missing R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, or R2_SECRET_ACCESS_KEY');
  }
  const key = cleanKey(rawKey);
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const amz = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = amz.slice(0, 8);
  const scope = `${day}/${REGION}/s3/aws4_request`;
  const uri = `/${bucketName()}/${key.split('/').map(enc).join('/')}`;
  const query = {
    ...extraQuery,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': amz,
    'X-Amz-Expires': String(Math.min(expiresIn, 604800)),
    'X-Amz-SignedHeaders': 'host',
  };
  const qs = Object.keys(query)
    .sort()
    .map((k) => `${enc(k)}=${enc(query[k])}`)
    .join('&');
  const canonical = [method, uri, qs, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, sha256Hex(canonical)].join('\n');
  let signingKey = hmac(`AWS4${secretAccessKey}`, day);
  for (const part of [REGION, 's3', 'aws4_request']) signingKey = hmac(signingKey, part);
  const sig = createHmac('sha256', signingKey).update(toSign).digest('hex');
  return `https://${host}${uri}?${qs}&X-Amz-Signature=${sig}`;
}

export async function putR2(rawKey, bodyBuffer, contentType = 'application/octet-stream') {
  const key = cleanKey(rawKey);
  const url = presignR2('PUT', key, 900);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'content-type': contentType,
      'content-length': String(Buffer.byteLength(bodyBuffer)),
    },
    body: bodyBuffer,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`R2 PUT failed (${res.status}) for ${key}: ${txt.slice(0, 200)}`);
  }
  return key;
}

export async function getR2Buffer(rawKey) {
  const key = cleanKey(rawKey);
  const url = presignR2('GET', key, 900);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`R2 GET failed (${res.status}) for ${key}`);
  }
  const ab = await res.arrayBuffer();
  return {
    buffer: Buffer.from(ab),
    contentType: res.headers.get('content-type') || 'application/octet-stream',
  };
}

export function mediaUrl(rawKey) {
  if (!rawKey) return null;
  const key = cleanKey(rawKey);
  return `/api/media/${key}`;
}
