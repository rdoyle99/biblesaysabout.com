// Personalized Bible Prayer & Blessing Song generator + pure-Node MP3 32-second frame slicer.
// Calls OpenAI gpt-4.1-mini (~2.5s) for bespoke Scripture-anchored lyrics and Google Lyria 3.5 via treg (~29s, $0.08/song).
import { getSongOccasionConfig, getSongStyleConfig } from './config.js';
import { stripDashes } from './ai.js';

const OPENAI = 'https://api.openai.com/v1';

const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLERATES_V1 = [44100, 48000, 32000, 0];
const SAMPLERATES_V2 = [22050, 24000, 16000, 0];
const SAMPLERATES_V25 = [11025, 12000, 8000, 0];

/**
 * Pure-Node MP3 frame slicer: preserves any ID3v2 header and slices cleanly on an exact MPEG audio frame
 * boundary at `maxSeconds` (default 32s) so preview audio never leaks the full song in DevTools.
 */
export function sliceMp3ToSeconds(mp3Buffer, maxSeconds = 32) {
  const buf = Buffer.isBuffer(mp3Buffer) ? mp3Buffer : Buffer.from(mp3Buffer);
  if (buf.length < 4096) return { previewBuffer: buf, estimatedTotalSec: 30, previewSec: 30 };

  let offset = 0;
  let id3End = 0;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33 && buf.length >= 10) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    id3End = Math.min(buf.length, 10 + tagSize);
    offset = id3End;
  }

  let totalSec = 0;
  let cutOffset = null;
  let previewSec = 0;
  let framesParsed = 0;

  while (offset + 4 <= buf.length) {
    const b0 = buf[offset];
    const b1 = buf[offset + 1];
    if (b0 === 0xff && (b1 & 0xe0) === 0xe0) {
      const versionBits = (b1 >> 3) & 0x03; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
      const layerBits = (b1 >> 1) & 0x03; // 1 = Layer III
      const b2 = buf[offset + 2];
      const brIdx = (b2 >> 4) & 0x0f;
      const srIdx = (b2 >> 2) & 0x03;
      const padding = (b2 >> 1) & 0x01;

      if (versionBits !== 1 && layerBits === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        const isV1 = versionBits === 3;
        const bitrateKbps = isV1 ? BITRATES_V1_L3[brIdx] : BITRATES_V2_L3[brIdx];
        const sampleRate =
          versionBits === 3
            ? SAMPLERATES_V1[srIdx]
            : versionBits === 2
              ? SAMPLERATES_V2[srIdx]
              : SAMPLERATES_V25[srIdx];
        const samplesPerFrame = isV1 ? 1152 : 576;
        const frameLen = Math.floor(((isV1 ? 144000 : 72000) * bitrateKbps) / sampleRate) + padding;

        if (frameLen >= 24 && offset + frameLen <= buf.length) {
          const frameDur = samplesPerFrame / sampleRate;
          totalSec += frameDur;
          framesParsed += 1;
          offset += frameLen;
          if (cutOffset === null && totalSec >= maxSeconds) {
            cutOffset = offset;
            previewSec = totalSec;
          }
          continue;
        }
      }
    }
    offset += 1;
  }

  if (framesParsed > 50 && cutOffset && cutOffset > id3End + 16384) {
    return {
      previewBuffer: buf.subarray(0, cutOffset),
      estimatedTotalSec: Math.round(totalSec),
      previewSec: Math.round(previewSec),
    };
  }

  // Fallback for unexpected encoding: slice at ~192 kbps (24 KB/s)
  const fallbackBytes = Math.min(buf.length, id3End + Math.round(maxSeconds * 24000));
  return {
    previewBuffer: buf.subarray(0, fallbackBytes),
    estimatedTotalSec: Math.max(60, Math.round((buf.length - id3End) / 24000)),
    previewSec: maxSeconds,
  };
}

export async function writePersonalizedSongLyrics({
  recipientName,
  relationship = 'Loved One',
  occasionId = 'encouragement',
  styleId = 'warm_acoustic',
  verseRef = '',
  verseText = '',
  personalNote = '',
  giverName = '',
}) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing OPENAI_API_KEY');

  const occ = getSongOccasionConfig(occasionId);
  const style = getSongStyleConfig(styleId);
  const name = stripDashes(String(recipientName || 'Friend').trim().slice(0, 40));
  const rel = stripDashes(String(relationship || 'Loved One').trim().slice(0, 40));
  const ref = stripDashes(String(verseRef || occ.defaultVerseRef).trim().slice(0, 80));
  const vText = stripDashes(String(verseText || occ.defaultVerseText).trim().slice(0, 420));
  const note = stripDashes(String(personalNote || '').trim().slice(0, 220));
  const giver = stripDashes(String(giverName || occ.defaultGiver).trim().slice(0, 60));

  const res = await fetch(`${OPENAI}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      temperature: 0.72,
      max_tokens: 1100,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: [
            'You are a gifted Christian songwriter writing an original, deeply moving acoustic Bible prayer and blessing song for a real person.',
            'Reply with strict JSON only: {"title": string, "verse1": string, "chorus": string, "verse2": string, "bridge": string, "outro": string}.',
            'Rules:',
            '1) Sing the recipient name clearly in the opening lines of Verse 1 (within the first 15 seconds of the song) AND again in the Chorus so they hear their exact name right away.',
            '2) Anchor the chorus and verse faithfully to the provided Bible verse and promise.',
            '3) Keep Verse 1 short (4 warm rhyming lines, ~30 to 40 words) so the song enters the Chorus right around 25 to 30 seconds.',
            '4) Keep Chorus memorable and emotional (4 lines), Verse 2 warm and personal (4 lines), Bridge uplifting (4 lines), Outro gentle (2 lines).',
            '5) Never use em dashes or en dashes. Never mention AI. Never invent unbiblical quotes spoken by Jesus.',
          ].join('\n'),
        },
        {
          role: 'user',
          content: [
            `Recipient first name: ${name}`,
            `Relationship: ${rel}`,
            `Occasion / need: ${occ.label}`,
            `From: ${giver}`,
            `Bible verse anchor: ${ref} - "${vText}"`,
            note ? `Personal detail to weave gently into the lyrics: ${note}` : '',
            `Musical feel: ${style.label} (${style.desc})`,
          ]
            .filter(Boolean)
            .join('\n'),
        },
      ],
    }),
    signal: AbortSignal.timeout(35000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Song lyric writer failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const j = await res.json();
  let parsed = {};
  try {
    parsed = JSON.parse(j.choices?.[0]?.message?.content || '{}');
  } catch {
    throw new Error('Could not parse song lyrics JSON.');
  }

  const cleanPart = (s) => stripDashes(String(s || '').trim());
  const title = cleanPart(parsed.title) || `A Prayer of Peace for ${name}`;
  const verse1 = cleanPart(parsed.verse1);
  const chorus = cleanPart(parsed.chorus);
  const verse2 = cleanPart(parsed.verse2);
  const bridge = cleanPart(parsed.bridge);
  const outro = cleanPart(parsed.outro);

  const chorusPreviewLines = chorus.split('\n').filter(Boolean).slice(0, 2).join('\n');
  const lyricsPreview = `[Verse 1]\n${verse1}\n\n[Chorus]\n${chorusPreviewLines}...`;
  const lyricsFull = [
    `[Verse 1]\n${verse1}`,
    `[Chorus]\n${chorus}`,
    `[Verse 2]\n${verse2}`,
    `[Chorus]\n${chorus}`,
    `[Bridge]\n${bridge}`,
    `[Outro]\n${outro}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const lyriaPrompt = [
    `${style.musicHint}.`,
    `Start singing gently after a brief 3-second acoustic intro so the vocals enter right away with warm, clear diction.`,
    `Original heartfelt Christian prayer and blessing song titled "${title}" written for ${name}.`,
    `Sing these exact lyrics clearly and warmly:`,
    lyricsFull,
  ].join('\n\n');

  return {
    title,
    verse1,
    chorus,
    verse2,
    bridge,
    outro,
    lyricsPreview,
    lyricsFull,
    lyriaPrompt,
  };
}

export async function composeSongViaTreg(lyriaPrompt) {
  const token = process.env.TREG_TOKEN;
  if (!token) throw new Error('Missing TREG_TOKEN for song composition');
  const org = process.env.TREG_ORG || '';
  const base = (process.env.TREG_URL || 'https://treg.to').replace(/\/$/, '');

  async function runOnce(promptText) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Treg-Token': token,
      'X-Treg-Key-Protocol': '1',
      'X-Treg-Client': 'bsa-vercel',
    };
    if (org) headers['X-Treg-Org'] = org;

    const res = await fetch(
      `${base}/call/google-ai.music-gen.lyria-3-5?model=lyria-3.5`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
        }),
        signal: AbortSignal.timeout(170000),
      }
    );

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Lyria 3.5 HTTP ${res.status}: ${txt.slice(0, 260)}`);
    }

    const j = await res.json();
    const cand = j?.candidates?.[0] || {};
    const parts = cand?.content?.parts || [];
    let b64 = null;
    for (const p of parts) {
      if (p.inlineData?.data) {
        b64 = p.inlineData.data;
        break;
      }
    }
    return {
      buffer: b64 ? Buffer.from(b64, 'base64') : null,
      finishReason: cand.finishReason || 'unknown',
    };
  }

  let out = await runOnce(lyriaPrompt);
  if (!out.buffer) {
    // One automatic gentle retry if Google returned RECITATION or empty candidate (unbilled on non-STOP)
    const softened = `${lyriaPrompt}\n\nKeep the melody completely original and acoustic with gentle vocal phrasing.`;
    out = await runOnce(softened);
  }
  if (!out.buffer) {
    throw new Error(`Song composition returned no audio (${out.finishReason})`);
  }
  return out.buffer;
}
