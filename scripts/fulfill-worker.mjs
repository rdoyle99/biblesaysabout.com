#!/usr/bin/env node
// Resumable, per-scene checkpointed Bible Storybook Film Fulfillment Worker for biblesaysabout.com.
// Runs via `node scripts/fulfill-worker.mjs --once` or `--loop`.
//
// Pipeline per order:
// 1. Auto-approves `script_review` orders past `script_auto_approve_at`.
// 2. Claims `queued_for_render` (or stale `rendering` > 15m) orders with a heartbeat.
// 3. Ensures `script_json` exists (5 or 6 faithful Bible-story chapters).
// 4. Synthesizes warm `fable` storybook chapter narration (`gpt-4o-mini-tts`).
// 5. Generates character-locked 1536x1024 3D storybook keyframes (`gpt-image-2` /v1/images/edits).
// 6. Animates clips into 1280x720 24fps video via `treg` Seedance 1 Lite (`replicate.video-gen.seedance-1-lite`),
//    with automatic 4K-supersampled 2.5D Ken-Burns FFmpeg cinema fallback if any clip times out.
// 7. Composes full vocal Custom Blessing & Scripture Song MP3 via `treg` Lyria 3.5 (`google-ai.music-gen.lyria-3-5`)
//    when tier includes song (Family Heirloom Bundle) or `--with-song`.
// 8. Builds 12-Page Printable Illustrated Keepsake Storybook PDF + Golden Under-the-Tree Gift Ticket PDF.
// 9. Stitches final 1280x720 24fps progressive H.264 + AAC MP4 (`-movflags +faststart`), uploads to R2,
//    marks `bsa_orders` `delivered`, and sends Resend delivery email!

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const p = path.join(ROOT, '.env.local');
  if (!fs.existsSync(p)) return;
  for (const raw of fs.readFileSync(p, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const idx = line.indexOf('=');
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[k]) process.env[k] = v;
  }
}
loadLocalEnv();

import { sbFetch, updateOrder } from '../lib/studio/db.js';
import { putR2, getR2Buffer } from '../lib/studio/r2.js';
import { getStoryConfig, getOccasionConfig, getTierConfig } from '../lib/studio/config.js';
import { generateMovieScript, synthesizeNarration } from '../lib/studio/ai.js';
import { generateStorybookPdf, generateGiftTicketPdf } from '../lib/studio/pdfs.js';
import { sendFilmDeliveredEmail, sendScriptReadyEmail, sendOpsAlertEmail } from '../lib/studio/emails.js';
import { renderCinemaTitlePng } from './title-card.mjs';

export const FFMPEG = ['/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg'].find((p) => fs.existsSync(p)) || 'ffmpeg';
export const FFPROBE = ['/usr/local/bin/ffprobe', '/opt/homebrew/bin/ffprobe'].find((p) => fs.existsSync(p)) || 'ffprobe';
export const TREG_BIN = fs.existsSync(path.join(os.homedir(), '.local/bin/treg'))
  ? path.join(os.homedir(), '.local/bin/treg')
  : 'treg';

export function probeDurationSec(filePath) {
  const out = execFileSync(
    FFPROBE,
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  const d = parseFloat(out);
  return Number.isFinite(d) && d > 0 ? d : 6.0;
}

export async function generateSceneKeyframeBuffer({ prompt, referencePngBuffers = [], quality = 'medium' }) {
  if (referencePngBuffers.length > 0) {
    const fd = new FormData();
    fd.append('model', 'gpt-image-2');
    fd.append('prompt', prompt);
    fd.append('size', '1536x1024');
    fd.append('quality', quality);
    referencePngBuffers.slice(0, 3).forEach((buf, idx) => {
      fd.append('image[]', new Blob([buf], { type: 'image/png' }), `char_${idx}.png`);
    });
    const res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: fd,
    });
    if (res.ok) {
      const j = await res.json();
      return Buffer.from(j.data[0].b64_json, 'base64');
    }
    console.warn('[fulfill] image/edits fallback to generations:', res.status);
  }
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-image-2',
      prompt,
      size: '1536x1024',
      quality,
    }),
  });
  if (!res.ok) throw new Error(`gpt-image-2 scene failed (${res.status}): ${(await res.text()).slice(0, 220)}`);
  const j = await res.json();
  return Buffer.from(j.data[0].b64_json, 'base64');
}

export async function animateShotToMp4({
  imagePath,
  outMp4Path,
  durationSec,
  motionPrompt,
  shotIndex,
  useTregI2v = false,
}) {
  const dur = Math.max(3.0, Math.min(12.0, Number(durationSec) || 5.0));

  if (useTregI2v) {
    try {
      const hostRes = spawnSync(TREG_BIN, ['host', imagePath], { encoding: 'utf8', timeout: 30000 });
      const hostedUrl = (hostRes.stdout || '').trim().split(/\s+/).find((s) => s.startsWith('http'));
      if (hostedUrl) {
        const i2vDur = Math.max(4, Math.min(6, Math.ceil(dur)));
        const payload = JSON.stringify({
          input: {
            image: hostedUrl,
            prompt:
              motionPrompt ||
              'Warm 3D animated storybook movie shot, gentle natural character movement, soft golden lantern cinema lighting',
            duration: i2vDur,
            resolution: '720p',
            aspect_ratio: '16:9',
          },
        });
        const callRes = spawnSync(
          TREG_BIN,
          [
            'call',
            'replicate.video-gen.seedance-1-lite',
            '--method',
            'POST',
            '--data',
            payload,
            '--await',
            '--timeout',
            '420',
          ],
          { encoding: 'utf8', timeout: 450000 }
        );
        if (callRes.status === 0 && callRes.stdout) {
          const parsed = JSON.parse(callRes.stdout);
          const videoUrl =
            typeof parsed.output === 'string'
              ? parsed.output
              : Array.isArray(parsed.output)
                ? parsed.output[0]
                : null;
          if (videoUrl && videoUrl.startsWith('http')) {
            const rawClip = `${outMp4Path}.raw.mp4`;
            const resp = await fetch(videoUrl);
            if (resp.ok) {
              fs.writeFileSync(rawClip, Buffer.from(await resp.arrayBuffer()));
              const rawDur = probeDurationSec(rawClip);
              const speedFactor = (dur / rawDur).toFixed(4);
              execFileSync(
                FFMPEG,
                [
                  '-y',
                  '-i',
                  rawClip,
                  '-vf',
                  `setpts=${speedFactor}*PTS,scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24,format=yuv420p`,
                  '-an',
                  '-t',
                  dur.toFixed(3),
                  '-c:v',
                  'libx264',
                  '-preset',
                  'fast',
                  '-crf',
                  '20',
                  outMp4Path,
                ],
                { stdio: 'ignore' }
              );
              fs.unlinkSync(rawClip);
              return { mode: 'seedance-720p', duration: dur };
            }
          }
        }
      }
    } catch (err) {
      console.warn(`[fulfill] treg i2v shot ${shotIndex} fallback to cinema 2.5D:`, err.message);
    }
  }

  // Smooth 4K-supersampled 24fps 2.5D Cinema Camera Pan/Zoom fallback
  const frames = Math.max(24, Math.round(dur * 24));
  const mode = shotIndex % 3;
  let zp;
  if (mode === 0) {
    zp = `scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160,zoompan=z='min(zoom+0.0009,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1280x720:fps=24`;
  } else if (mode === 1) {
    zp = `scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160,zoompan=z='if(eq(on,1),1.14,max(1.0,zoom-0.0009))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1280x720:fps=24`;
  } else {
    zp = `scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160,zoompan=z='1.10':x='(iw-iw/zoom)*(on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=1280x720:fps=24`;
  }

  execFileSync(
    FFMPEG,
    [
      '-y',
      '-loop',
      '1',
      '-i',
      imagePath,
      '-vf',
      `${zp},format=yuv420p`,
      '-t',
      dur.toFixed(3),
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      outMp4Path,
    ],
    { stdio: 'ignore' }
  );

  return { mode: 'cinema-2.5d', duration: dur };
}

export function generateCustomSongViaTreg({ promptText, outMp3Path }) {
  const payload = JSON.stringify({
    contents: [{ parts: [{ text: promptText }] }],
  });
  const res = spawnSync(
    TREG_BIN,
    ['call', 'google-ai.music-gen.lyria-3-5', '--method', 'POST', '--query', 'model=lyria-3.5', '--data', payload],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180000 }
  );
  if (res.status !== 0 || !res.stdout) {
    throw new Error(`Lyria 3.5 failed: ${(res.stderr || '').slice(0, 240)}`);
  }
  const j = JSON.parse(res.stdout);
  const cand = j?.candidates?.[0] || {};
  const parts = cand?.content?.parts || [];
  let b64 = null;
  let lyricsOut = '';
  for (const p of parts) {
    if (p.inlineData?.data) b64 = p.inlineData.data;
    if (p.text) lyricsOut += p.text + '\n';
  }
  if (!b64) {
    throw new Error(`Lyria 3.5 returned no audio inlineData (finishReason=${cand.finishReason || 'unknown'})`);
  }
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(outMp3Path, buf);
  return { buffer: buf, lyricsOut: lyricsOut.trim() };
}

export async function ensureOrchestralBed(bedPath, durationSec = 220) {
  try {
    const r2Bed = await getR2Buffer('samples/bsa/biblical-score-bed.mp3');
    if (r2Bed?.buffer?.length > 10000) {
      fs.writeFileSync(bedPath, r2Bed.buffer);
      return bedPath;
    }
  } catch {}
  const expr =
    '0.08*sin(2*PI*261.63*t)*(0.6+0.4*sin(2*PI*0.14*t))+' +
    '0.06*sin(2*PI*329.63*t)*(0.6+0.4*sin(2*PI*0.10*t+1))+' +
    '0.06*sin(2*PI*392.00*t)*(0.6+0.4*sin(2*PI*0.12*t+2))+' +
    '0.04*sin(2*PI*493.88*t)*(0.5+0.5*sin(2*PI*0.08*t+3))+' +
    '0.05*sin(2*PI*130.81*t)';
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `aevalsrc=${expr}:s=44100:d=${Math.ceil(durationSec)}`,
      '-af',
      'lowpass=f=1800,afade=t=in:st=0:d=2,afade=t=out:st=' + (Math.ceil(durationSec) - 4) + ':d=4',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      bedPath,
    ],
    { stdio: 'ignore' }
  );
  return bedPath;
}

export async function renderFullOrder(order, { useTregI2v = true, forceSong = false } = {}) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), `bsa-render-${order.id.slice(0, 8)}-`));
  console.log(`[fulfill] Starting Bible film render for ${order.order_number} (${order.id}) in ${workDir}`);

  try {
    const answers = order.answers_json || {};
    const childName = order.child_name || answers.childName || 'Caleb';
    const childTraits = order.child_traits || answers.childTraits || 'joyful young child in a warm storybook tunic';
    const story = getStoryConfig(order.story_slug || answers.storySlug);
    const occ = getOccasionConfig(order.occasion || answers.occasion);
    const tier = getTierConfig(order.tier_id || 'heirloom');
    const wantSong = forceSong || tier.includesSong;

    const charRefs = [];
    for (const c of order.characters_json || []) {
      if (c.r2Key) {
        try {
          const { buffer } = await getR2Buffer(c.r2Key);
          charRefs.push(buffer);
        } catch (e) {
          console.warn('[fulfill] Could not load char ref', c.r2Key, e.message);
        }
      }
    }

    let script = order.script_json;
    if (!script || !Array.isArray(script.chapters) || !script.chapters.length) {
      script = await generateMovieScript(order);
      await updateOrder(order.id, { script_json: script });
    }

    const renderState = {
      ...(order.render_state || {}),
      totalChapters: script.chapters.length,
      completedChapters: 0,
    };
    const chapterClips = [];
    const chapterNarrations = [];
    const allKeyframeBuffers = [];

    for (let ci = 0; ci < script.chapters.length; ci++) {
      const ch = script.chapters[ci];
      const chNum = ci + 1;
      await updateOrder(order.id, {
        status: 'rendering',
        render_heartbeat_at: new Date().toISOString(),
        render_state: { ...renderState, currentChapter: chNum },
      });

      const audioR2Key = `bsa/orders/${order.id}/ch_${chNum}_voice.mp3`;
      const localVoice = path.join(workDir, `ch_${chNum}_voice.mp3`);
      let voiceBuf;
      if (renderState[`ch_${chNum}_voice`]) {
        try {
          voiceBuf = (await getR2Buffer(audioR2Key)).buffer;
        } catch {}
      }
      if (!voiceBuf) {
        voiceBuf = await synthesizeNarration(ch.narration);
        await putR2(audioR2Key, voiceBuf, 'audio/mpeg');
        renderState[`ch_${chNum}_voice`] = audioR2Key;
      }
      fs.writeFileSync(localVoice, voiceBuf);
      const voiceDur = probeDurationSec(localVoice);
      const chapterTotalDur = voiceDur + 0.9;

      const paddedVoice = path.join(workDir, `ch_${chNum}_voice_pad.wav`);
      execFileSync(
        FFMPEG,
        ['-y', '-i', localVoice, '-af', 'adelay=450|450,apad=pad_dur=0.45', '-ar', '44100', '-ac', '2', paddedVoice],
        { stdio: 'ignore' }
      );
      chapterNarrations.push(paddedVoice);

      const shots = Array.isArray(ch.shots) && ch.shots.length >= 2 ? ch.shots.slice(0, 2) : ch.shots.slice(0, 1);
      const perShotDur = chapterTotalDur / shots.length;

      for (let si = 0; si < shots.length; si++) {
        const globalShotIdx = ci * 2 + si;
        const shot = shots[si];
        const imgKey = `bsa/orders/${order.id}/shot_${globalShotIdx}.png`;
        const localImg = path.join(workDir, `shot_${globalShotIdx}.png`);
        let imgBuf;

        if (renderState[`shot_${globalShotIdx}_img`]) {
          try {
            imgBuf = (await getR2Buffer(imgKey)).buffer;
          } catch {}
        }
        if (!imgBuf) {
          const fullVisualPrompt =
            `3D Pixar and Disney animated storybook feature-film widescreen frame (no text, no letters, no watermarks). ` +
            `Featuring ${childName} (${childTraits}). ${shot.visualPrompt || shot.prompt}. ` +
            `Setting: ${story.settingHint}. Warm golden lantern rim lighting, reverent joyful atmosphere.`;
          imgBuf = await generateSceneKeyframeBuffer({
            prompt: fullVisualPrompt,
            referencePngBuffers: charRefs,
            quality: 'medium',
          });
          await putR2(imgKey, imgBuf, 'image/png');
          renderState[`shot_${globalShotIdx}_img`] = imgKey;
        }
        fs.writeFileSync(localImg, imgBuf);
        if (si === 0) allKeyframeBuffers.push(imgBuf);

        const localShotMp4 = path.join(workDir, `shot_${globalShotIdx}.mp4`);
        await animateShotToMp4({
          imagePath: localImg,
          outMp4Path: localShotMp4,
          durationSec: perShotDur,
          motionPrompt: shot.motionPrompt,
          shotIndex: globalShotIdx,
          // Animate hero shot 0 of each chapter with Seedance 720p, and pair shot 1 with smooth 4K 2.5D cinema camera!
          useTregI2v: useTregI2v && si === 0,
        });
        chapterClips.push(localShotMp4);
      }

      renderState.completedChapters = chNum;
      await updateOrder(order.id, { render_state: renderState, render_heartbeat_at: new Date().toISOString() });
    }

    const bgSourcePath = path.join(workDir, 'shot_0.png');
    const introCardPng = path.join(workDir, 'intro_card.png');
    renderCinemaTitlePng({
      bgPath: bgSourcePath,
      outPath: introCardPng,
      title: script.title || `${childName}: ${story.posterSuffix}`,
      subtitle: script.subtitle || `${order.gift_giver || occ.defaultGiver} · ${story.scriptureRef}`,
    });
    const introMp4 = path.join(workDir, 'intro.mp4');
    execFileSync(
      FFMPEG,
      [
        '-y',
        '-loop',
        '1',
        '-i',
        introCardPng,
        '-vf',
        'scale=1280:720,fps=24,fade=t=in:st=0:d=0.8,format=yuv420p',
        '-t',
        '4.2',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '20',
        introMp4,
      ],
      { stdio: 'ignore' }
    );

    let songR2Key = renderState.songKey || null;
    const localSongMp3 = path.join(workDir, 'blessing-song.mp3');
    if (wantSong) {
      if (songR2Key) {
        try {
          fs.writeFileSync(localSongMp3, (await getR2Buffer(songR2Key)).buffer);
        } catch {
          songR2Key = null;
        }
      }
      if (!songR2Key) {
        const primaryPrompt =
          `Warm, joyful acoustic folk-worship lullaby and family blessing song with clear, tender human vocals, fingerpicked acoustic guitar, soft piano, and strings. ` +
          `Singing a personal Scripture blessing over a child named ${childName}. Lyrics:\n` +
          (script.songLyrics ||
            `Verse 1:\nLittle ${childName}, walk inside God's light tonight.\nChorus:\nMay God watch over you and keep you, ${childName}, and fill your heart with peace.`);
        try {
          const { buffer: songBuf } = generateCustomSongViaTreg({ promptText: primaryPrompt, outMp3Path: localSongMp3 });
          songR2Key = `bsa/orders/${order.id}/blessing-song.mp3`;
          await putR2(songR2Key, songBuf, 'audio/mpeg');
          renderState.songKey = songR2Key;
        } catch (err1) {
          console.warn('[fulfill] Blessing song primary attempt warning, retrying original lyrics:', err1.message);
          try {
            const retryPrompt =
              `Warm acoustic folk-worship lullaby with gentle human vocals, fingerpicked guitar, and soft piano singing an original family blessing for ${childName}. Lyrics:\n` +
              `Verse 1:\nSweet ${childName}, step into the golden morning light,\nHeld in grace through every shadow of the night.\n` +
              `Chorus:\n${order.gift_giver || 'From your family'} we pray peace around your days,\nWalk in kindness, joy, and courage all your ways, dear ${childName}.`;
            const { buffer: songBuf2 } = generateCustomSongViaTreg({ promptText: retryPrompt, outMp3Path: localSongMp3 });
            songR2Key = `bsa/orders/${order.id}/blessing-song.mp3`;
            await putR2(songR2Key, songBuf2, 'audio/mpeg');
            renderState.songKey = songR2Key;
          } catch (err2) {
            console.warn('[fulfill] Lyria fallback to narrated worship blessing:', err2.message);
            try {
              const spoken = await synthesizeNarration(
                `${childName}, this blessing is ${order.gift_giver || 'from your family'}. May God bless you and keep you, shine His light upon your path, and give you peace all the days of your life.`
              );
              const spokenMp3 = path.join(workDir, 'blessing-voice.mp3');
              fs.writeFileSync(spokenMp3, spoken);
              const vDur = probeDurationSec(spokenMp3) + 4.0;
              const bPath = await ensureOrchestralBed(path.join(workDir, 'song-bed.mp3'), vDur + 4);
              execFileSync(
                FFMPEG,
                [
                  '-y',
                  '-i',
                  spokenMp3,
                  '-i',
                  bPath,
                  '-filter_complex',
                  `[0:a]adelay=1200|1200,volume=1.2,apad=whole_dur=${vDur.toFixed(2)}[vo];` +
                    `[1:a]volume=0.35,atrim=0:${vDur.toFixed(2)},afade=t=in:st=0:d=1.0,afade=t=out:st=${(vDur - 2.0).toFixed(2)}:d=2.0[bg];` +
                    `[vo][bg]amix=inputs=2:duration=first[aout]`,
                  '-map',
                  '[aout]',
                  '-c:a',
                  'libmp3lame',
                  '-b:a',
                  '160k',
                  localSongMp3,
                ],
                { stdio: 'ignore' }
              );
              songR2Key = `bsa/orders/${order.id}/blessing-song.mp3`;
              await putR2(songR2Key, fs.readFileSync(localSongMp3), 'audio/mpeg');
              renderState.songKey = songR2Key;
            } catch (err3) {
              console.warn('[fulfill] Blessing song fallback failed:', err3.message);
            }
          }
        }
      }
    }

    const outroDur = songR2Key ? 26.0 : 6.0;
    const outroMp4 = path.join(workDir, 'outro.mp4');
    const lastShotImg = path.join(workDir, `shot_${Math.max(0, chapterClips.length - 1)}.png`);
    const outroCardPng = path.join(workDir, 'outro_card.png');
    renderCinemaTitlePng({
      bgPath: fs.existsSync(lastShotImg) ? lastShotImg : bgSourcePath,
      outPath: outroCardPng,
      title: (script.dedication || answers.dedication || `God bless you always, ${childName}`).slice(0, 68),
      subtitle: `${order.gift_giver || occ.defaultGiver}  ·  ${story.memoryVerseRef}`,
    });
    execFileSync(
      FFMPEG,
      [
        '-y',
        '-loop',
        '1',
        '-i',
        outroCardPng,
        '-vf',
        `scale=1280:720,fps=24,fade=t=out:st=${(outroDur - 1.5).toFixed(1)}:d=1.5,format=yuv420p`,
        '-t',
        outroDur.toFixed(1),
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '20',
        outroMp4,
      ],
      { stdio: 'ignore' }
    );

    const concatList = path.join(workDir, 'videos.txt');
    fs.writeFileSync(concatList, [introMp4, ...chapterClips, outroMp4].map((p) => `file '${p}'`).join('\n'));
    const silentVideo = path.join(workDir, 'video_silent.mp4');
    execFileSync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', silentVideo], {
      stdio: 'ignore',
    });
    const totalVideoDur = probeDurationSec(silentVideo);

    const introSilence = path.join(workDir, 'intro_sil.wav');
    execFileSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', '4.2', introSilence], {
      stdio: 'ignore',
    });
    const audioList = path.join(workDir, 'audios.txt');
    fs.writeFileSync(audioList, [introSilence, ...chapterNarrations].map((p) => `file '${p}'`).join('\n'));
    const voiceTrack = path.join(workDir, 'voice_full.wav');
    execFileSync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', audioList, '-c:a', 'pcm_s16le', voiceTrack], {
      stdio: 'ignore',
    });
    const voiceFullDur = probeDurationSec(voiceTrack);

    const bedPath = await ensureOrchestralBed(path.join(workDir, 'bed.mp3'), totalVideoDur + 10);
    const finalMp4 = path.join(workDir, 'final_film.mp4');

    if (songR2Key && fs.existsSync(localSongMp3)) {
      const songStartMs = Math.max(0, Math.round((voiceFullDur - 0.5) * 1000));
      execFileSync(
        FFMPEG,
        [
          '-y',
          '-i',
          silentVideo,
          '-i',
          voiceTrack,
          '-i',
          bedPath,
          '-i',
          localSongMp3,
          '-filter_complex',
          `[1:a]volume=1.18,apad=whole_dur=${totalVideoDur.toFixed(2)}[vo];` +
            `[2:a]volume=0.15,afade=t=out:st=${Math.max(1, voiceFullDur - 1).toFixed(1)}:d=2.0,atrim=0:${totalVideoDur.toFixed(2)}[bg];` +
            `[3:a]volume=0.85,afade=t=in:st=0:d=1.2,adelay=${songStartMs}|${songStartMs},atrim=0:${totalVideoDur.toFixed(2)}[sg];` +
            `[vo][bg][sg]amix=inputs=3:duration=first:dropout_transition=2,afade=t=out:st=${(totalVideoDur - 1.5).toFixed(2)}:d=1.5[aout]`,
          '-map',
          '0:v',
          '-map',
          '[aout]',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '160k',
          '-movflags',
          '+faststart',
          '-shortest',
          finalMp4,
        ],
        { stdio: 'ignore' }
      );
    } else {
      execFileSync(
        FFMPEG,
        [
          '-y',
          '-i',
          silentVideo,
          '-i',
          voiceTrack,
          '-i',
          bedPath,
          '-filter_complex',
          `[1:a]volume=1.18,apad=whole_dur=${totalVideoDur.toFixed(2)}[vo];` +
            `[2:a]volume=0.17,atrim=0:${totalVideoDur.toFixed(2)},afade=t=out:st=${(totalVideoDur - 1.8).toFixed(2)}:d=1.8[bg];` +
            `[vo][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
          '-map',
          '0:v',
          '-map',
          '[aout]',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '160k',
          '-movflags',
          '+faststart',
          '-shortest',
          finalMp4,
        ],
        { stdio: 'ignore' }
      );
    }

    const videoKey = `bsa/orders/${order.id}/film.mp4`;
    await putR2(videoKey, fs.readFileSync(finalMp4), 'video/mp4');

    let storybookKey = null;
    let giftTicketKey = order.deliverables_json?.giftTicketKey || null;
    try {
      if (tier.includesStorybook) {
        const sbBuf = await generateStorybookPdf({
          title: script.title,
          subtitle: script.subtitle,
          childName,
          scriptureRef: story.scriptureRef,
          memoryVerseRef: script.memoryVerseRef || story.memoryVerseRef,
          memoryVerseText: script.memoryVerseText || story.memoryVerseText,
          songLyrics: wantSong ? script.songLyrics : null,
          chapters: script.chapters,
          sceneImageBuffers: allKeyframeBuffers,
          dedication: script.dedication || answers.dedication || '',
        });
        storybookKey = `bsa/orders/${order.id}/storybook.pdf`;
        await putR2(storybookKey, sbBuf, 'application/pdf');
      }
      if (!giftTicketKey) {
        const base = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.biblesaysabout.com').replace(/\/$/, '');
        const gtBuf = await generateGiftTicketPdf({
          orderNumber: order.order_number,
          childName,
          title: script.title,
          subtitle: script.subtitle,
          scriptureRef: story.scriptureRef,
          watchUrl: `${base}/watch/${order.gift_token}`,
          occasionLabel: occ.label,
          giftGiver: order.gift_giver || answers.giftGiver || occ.defaultGiver,
          dedication: script.dedication || answers.dedication || '',
        });
        giftTicketKey = `bsa/orders/${order.id}/gift-ticket.pdf`;
        await putR2(giftTicketKey, gtBuf, 'application/pdf');
      }
    } catch (pdfErr) {
      console.warn('[fulfill] PDF warning:', pdfErr.message);
    }

    const deliverables = {
      videoKey,
      posterKey: order.poster_json?.r2Key || null,
      songKey: songR2Key,
      storybookKey,
      giftTicketKey,
      durationSec: Math.round(totalVideoDur),
    };

    await updateOrder(order.id, {
      status: 'delivered',
      deliverables_json: deliverables,
      delivered_at: new Date().toISOString(),
    });

    const videoBytes = fs.statSync(finalMp4).size;
    console.log(
      `[fulfill] Uploaded R2 deliverables for ${order.order_number}: video=${videoKey} (${(videoBytes / 1048576).toFixed(2)} MB), song=${songR2Key || 'none'}, storybook=${storybookKey || 'none'}, ticket=${giftTicketKey || 'none'}`
    );

    if (order.email) {
      const base = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.biblesaysabout.com').replace(/\/$/, '');
      const watchUrl = `${base}/watch/${order.gift_token}`;
      const mailRes = await sendFilmDeliveredEmail({
        to: order.email,
        childName,
        title: script.title,
        orderUrl: `${base}/order?o=${order.id}&k=${order.client_token}`,
        watchUrl,
      });
      console.log(
        `[fulfill] Resend delivery email (${mailRes?.ok ? `ok id=${mailRes.id}` : `failed`}) -> ${order.email} | TV watch link: ${watchUrl}`
      );
    }

    console.log(`[fulfill] DELIVERED ${order.order_number} (${Math.round(totalVideoDur)}s, ${(videoBytes / 1048576).toFixed(2)} MB)`);
    return deliverables;
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

async function pollCycle({ useTregI2v = true, forceSong = false } = {}) {
  const nowIso = new Date().toISOString();

  // 0. Watchdog: heal any paid order older than 5 minutes whose script_json never finished generating
  const missingScriptCutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const stuckScript = await sbFetch(
    `bsa_orders?paid_at=not.is.null&paid_at=lte.${encodeURIComponent(missingScriptCutoff)}&script_json=is.null&limit=5`
  ).catch(() => []);
  for (const row of stuckScript || []) {
    console.log(`[fulfill] Healing missing script for paid order ${row.order_number}`);
    const script = await generateMovieScript(row);
    const autoHrs = 4;
    const autoAt = new Date(Date.now() + autoHrs * 3600 * 1000).toISOString();
    await updateOrder(row.id, {
      status: 'script_review',
      script_json: script,
      script_ready_at: nowIso,
      script_auto_approve_at: autoAt,
    });
    if (row.email) {
      try {
        const base = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.biblesaysabout.com').replace(/\/$/, '');
        await sendScriptReadyEmail({
          to: row.email,
          childName: row.child_name || row.answers_json?.childName || 'your child',
          title: script.title,
          orderUrl: `${base}/order?o=${row.id}&k=${row.client_token}`,
          giftTicketUrl: row.deliverables_json?.giftTicketKey
            ? `${base}/api/media/${row.deliverables_json.giftTicketKey}`
            : null,
          autoApproveHours: autoHrs,
        });
      } catch {}
    }
  }

  // 1. Auto-approve expired script_review orders past their auto-approve cutoff
  const due = await sbFetch(
    `bsa_orders?status=eq.script_review&script_auto_approve_at=lte.${encodeURIComponent(nowIso)}&limit=10`
  ).catch(() => []);
  for (const o of due || []) {
    console.log(`[fulfill] Auto-approving ${o.order_number} past cutoff`);
    await updateOrder(o.id, { status: 'queued_for_render', script_approved_at: nowIso });
  }

  // 2. Recover any stale `rendering` job whose heartbeat is older than 20 minutes
  const staleCutoff = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const stale = await sbFetch(
    `bsa_orders?status=eq.rendering&render_heartbeat_at=lte.${encodeURIComponent(staleCutoff)}&limit=5`
  ).catch(() => []);
  for (const row of stale || []) {
    const prevAttempts = Number(row.render_state?.attempts || 0);
    if (prevAttempts >= 3) {
      if (!row.render_state?.quarantined) {
        console.error(`[fulfill] Quarantining ${row.order_number} after ${prevAttempts} stale attempts`);
        await updateOrder(row.id, {
          render_state: { ...(row.render_state || {}), quarantined: true },
          render_heartbeat_at: new Date().toISOString(),
        });
        await sendOpsAlertEmail({
          subject: `quarantined stale render ${row.order_number}`,
          text: `Order ${row.order_number} (${row.id}) hit ${prevAttempts} stale render attempts and was quarantined so other orders keep flowing.`,
        }).catch(() => {});
      }
      continue;
    }
    console.warn(`[fulfill] Recovering stale render ${row.order_number} (attempt ${prevAttempts + 1})`);
    await updateOrder(row.id, { status: 'queued_for_render' });
  }

  // 3. Claim next queued_for_render order (skipping any quarantined order after 3 hard crashes)
  const queued = await sbFetch('bsa_orders?status=eq.queued_for_render&order=paid_at.asc,created_at.asc&limit=5').catch(
    () => []
  );
  const job = (queued || []).find((o) => !o.render_state?.quarantined);
  if (!job) return false;

  const attemptNum = Number(job.render_state?.attempts || 0) + 1;
  await updateOrder(job.id, {
    render_state: { ...(job.render_state || {}), attempts: attemptNum },
    render_heartbeat_at: new Date().toISOString(),
  });

  try {
    await renderFullOrder(job, { useTregI2v, forceSong });
    return true;
  } catch (err) {
    const quarantine = attemptNum >= 3;
    console.error(`[fulfill] Render attempt ${attemptNum} failed for ${job.order_number}:`, err.message);
    await updateOrder(job.id, {
      status: 'queued_for_render',
      render_state: {
        ...(job.render_state || {}),
        attempts: attemptNum,
        lastError: err.message,
        failedAt: new Date().toISOString(),
        quarantined: quarantine,
      },
    }).catch(() => {});
    await sendOpsAlertEmail({
      subject: `render failed (${job.order_number}, attempt ${attemptNum}${quarantine ? ' QUARANTINED' : ''})`,
      text: `Order: ${job.order_number} (${job.id})\nEmail: ${job.email || 'n/a'}\nAttempt: ${attemptNum}\nError: ${err.stack || err.message}`,
    }).catch(() => {});
    throw err;
  }
}

function writeHeartbeat(state) {
  try {
    const logDir = path.join(os.homedir(), 'Library/Logs');
    const target = fs.existsSync(logDir)
      ? path.join(logDir, 'bsa-fulfill-heartbeat.json')
      : path.join(ROOT, '.fulfill-heartbeat.json');
    fs.writeFileSync(
      target,
      JSON.stringify({ updatedAt: new Date().toISOString(), pid: process.pid, ...state }, null, 2)
    );
  } catch {}
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const loop = args.includes('--loop');
  const forceSong = args.includes('--with-song');
  const useTregI2v =
    process.env.DISABLE_TREG_I2V === '1'
      ? false
      : args.includes('--i2v') || process.env.ENABLE_TREG_I2V !== '0';
  const specificId = args.find((a) => a.startsWith('--order='))?.split('=')[1];

  (async () => {
    if (specificId) {
      const rows = await sbFetch(`bsa_orders?id=eq.${encodeURIComponent(specificId)}&limit=1`);
      if (!rows?.length) throw new Error(`Order ${specificId} not found`);
      await renderFullOrder(rows[0], { useTregI2v, forceSong });
      writeHeartbeat({ ok: true, worked: true, orderId: specificId });
      process.exit(0);
    }

    do {
      try {
        const worked = await pollCycle({ useTregI2v, forceSong });
        writeHeartbeat({ ok: true, worked });
        if (!loop) break;
        if (!worked) await new Promise((r) => setTimeout(r, 25000));
      } catch (err) {
        console.error('[fulfill] cycle error:', err.message);
        writeHeartbeat({ ok: false, error: err.message });
        await sendOpsAlertEmail({
          subject: 'fulfill-worker cycle error',
          text: err.stack || err.message,
        }).catch(() => {});
        if (!loop) process.exit(1);
        await new Promise((r) => setTimeout(r, 30000));
      }
    } while (loop);
  })();
}
