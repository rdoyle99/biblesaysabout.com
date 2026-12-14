// Voice dictation via whisper-1 seeded with child & family names.
import { isBotRequest } from '@/lib/studio/bots';
import { transcribeAudio } from '@/lib/studio/ai';
import { json } from '@/lib/studio/orders';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req) {
  if (isBotRequest(req)) return json({ ok: false, error: 'Unavailable.' }, 403);
  try {
    const fd = await req.formData();
    const file = fd.get('file');
    if (!file || typeof file === 'string') return json({ ok: false, error: 'No audio received.' }, 400);
    const namesRaw = String(fd.get('names') || '');
    const hintNames = namesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const buf = Buffer.from(await file.arrayBuffer());
    if (!buf.length || buf.length > 10 * 1024 * 1024) {
      return json({ ok: false, error: 'Please record a shorter clip.' }, 413);
    }
    const out = await transcribeAudio(buf, file.name || 'voice.webm', hintNames);
    return json({ ok: true, text: out.text });
  } catch (err) {
    console.error('[studio/dictate] failed:', err.message);
    return json({ ok: false, error: 'Could not transcribe audio. Please type your dedication below.' }, 502);
  }
}
