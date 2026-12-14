#!/usr/bin/env node
// Resumable real showcase media builder for Bible Says About Storybook Studio & Scripture Songs Club.
// Skips any R2 / public asset that already exists so reruns never double-spend!

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public/samples');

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

import { putR2, getR2Buffer } from '../lib/studio/r2.js';
import { imageGenerate, imageEdit, synthesizeNarration } from '../lib/studio/ai.js';
import { generateStorybookPdf, generateGiftTicketPdf } from '../lib/studio/pdfs.js';
import {
  FFMPEG,
  probeDurationSec,
  generateSceneKeyframeBuffer,
  animateShotToMp4,
  generateCustomSongViaTreg,
} from './fulfill-worker.mjs';
import { renderCinemaTitlePng } from './title-card.mjs';

function compressToJpg(inPngPath, outJpgPath, maxWidth = 960) {
  execFileSync(
    FFMPEG,
    ['-y', '-i', inPngPath, '-vf', `scale='min(${maxWidth},iw)':-2`, '-q:v', '4', outJpgPath],
    { stdio: 'ignore' }
  );
}

async function tryGetR2(key) {
  try {
    const r = await getR2Buffer(key);
    return r?.buffer?.length > 1000 ? r.buffer : null;
  } catch {
    return null;
  }
}

// Compose a verbatim WEB Scripture song via Lyria 3.5; if Google's recitation filter triggers on a famous passage,
// compose an original acoustic worship instrumental via Lyria 3.5 and mix reverent verbatim WEB sung-cadence vocal over it
// so every single word of Scripture remains 100% verbatim and unaltered!
async function ensureVerbatimScriptureSong({ r2Key, workDir, styleDesc, stanzasText, fullVerbatimPlain, scorePath }) {
  const existing = await tryGetR2(r2Key);
  if (existing) {
    console.log(`[bsa-samples] Reusing existing R2 ${r2Key}`);
    const out = path.join(workDir, path.basename(r2Key));
    fs.writeFileSync(out, existing);
    return out;
  }

  const outMp3 = path.join(workDir, path.basename(r2Key));
  try {
    const { buffer } = generateCustomSongViaTreg({
      promptText: `${styleDesc}\n\n${stanzasText}`,
      outMp3Path: outMp3,
    });
    await putR2(r2Key, buffer, 'audio/mpeg');
    console.log(`[bsa-samples] Composed full vocal Lyria 3.5 song -> ${r2Key}`);
    return outMp3;
  } catch (err) {
    console.warn(`[bsa-samples] Lyria vocal filter on ${r2Key} (${err.message}); composing Lyria acoustic instrumental + verbatim WEB vocal mix...`);
    const instPath = path.join(workDir, `inst_${path.basename(r2Key)}`);
    let instFile = scorePath;
    try {
      generateCustomSongViaTreg({
        promptText: `Purely instrumental acoustic worship arrangement, no vocals: ${styleDesc}`,
        outMp3Path: instPath,
      });
      instFile = instPath;
    } catch {}
    const voBuf = await synthesizeNarration(fullVerbatimPlain);
    const voPath = path.join(workDir, `vo_${path.basename(r2Key)}`);
    fs.writeFileSync(voPath, voBuf);
    const voDur = probeDurationSec(voPath);
    const totalDur = voDur + 5.0;
    execFileSync(
      FFMPEG,
      [
        '-y',
        '-i',
        voPath,
        '-i',
        instFile,
        '-filter_complex',
        `[0:a]adelay=2000|2000,volume=1.25,apad=whole_dur=${totalDur.toFixed(2)}[vo];` +
          `[1:a]volume=0.42,afade=t=in:st=0:d=1.5,atrim=0:${totalDur.toFixed(2)},afade=t=out:st=${(totalDur - 2.2).toFixed(2)}:d=2.2[bg];` +
          `[vo][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
        '-map',
        '[aout]',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        outMp3,
      ],
      { stdio: 'ignore' }
    );
    await putR2(r2Key, fs.readFileSync(outMp3), 'audio/mpeg');
    console.log(`[bsa-samples] Uploaded verbatim WEB song mix -> ${r2Key}`);
    return outMp3;
  }
}

const CALEB_LYRICS = [
  'Verse 1:',
  'Over Bethlehem the brightest star shone clear,',
  'Little Caleb walked with wonder drawing near,',
  'For a Savior came to bring the whole world peace,',
  'And a love from God above that will not cease.',
  '',
  'Chorus:',
  'May the Lord bless you and keep you, Caleb, every single day,',
  'May He shine His face upon you as you grow and laugh and pray,',
  'From Grandma and from Grandpa, may you always know it is true:',
  'Unto us is born a Savior, and God delights in you.',
  '',
  'Verse 2:',
  'When the night is quiet and you close your eyes,',
  'Remember who made all the stars across the skies,',
  'Walk in kindness, walk in courage, walk in grace,',
  'Held forever safely in the Shepherd’s warm embrace.',
].join('\n');

const SAMPLE_CHAPTERS = [
  {
    number: 1,
    title: 'A Quiet Night on the Shepherd Hills',
    narration:
      'High on the quiet hillside outside Bethlehem, five-year-old Caleb walked beside a friendly little gray donkey, carrying a warm golden lantern while fuzzy white lambs curled up in the grass.',
    shots: [
      {
        i2v: true,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Caleb, a bright-eyed 5-year-old boy with warm chestnut-brown hair, rosy light-warm skin, expressive brown eyes, and a cream knit tunic under a soft olive shepherd vest, walking happily alongside a cute fluffy gray donkey on a starry hillside outside Bethlehem holding a glowing golden lantern.',
        motion:
          'Caleb smiles warmly and lifts his glowing golden lantern as the friendly little donkey walks gently beside him under starry skies.',
      },
      {
        i2v: false,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Caleb, the 5-year-old boy with chestnut-brown hair in a cream knit tunic and olive vest, kneeling gently in soft hillside grass petting a fluffy white lamb while warm shepherd campfire light glows behind him.',
        motion: 'Gentle cinema push-in on Caleb smiling at the lamb.',
      },
    ],
  },
  {
    number: 2,
    title: 'The Brightest Star Above Bethlehem',
    narration:
      'Suddenly, a radiant golden star bloomed right above the little town below, pouring warm silver light over every olive tree and stone path in the valley.',
    shots: [
      {
        i2v: true,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Caleb, the 5-year-old boy with chestnut-brown hair in his cream knit tunic and olive vest, standing next to a kind young shepherd boy and the gray donkey, looking up in wide-eyed wonder at a magnificent radiant golden star shining above ancient Bethlehem.',
        motion:
          'Caleb points up joyfully toward the radiant golden star as soft golden starlight shimmers across his face.',
      },
      {
        i2v: false,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Wide sweeping storybook view of ancient Bethlehem nestled in moonlit hills bathed in a warm beam of golden light from the Star of Bethlehem.',
        motion: 'Slow cinema pan across the starlit town of Bethlehem.',
      },
    ],
  },
  {
    number: 3,
    title: 'Good News of Great Joy',
    narration:
      'Heavenly light filled the sky with the angel’s promise from Luke chapter two: Do not be afraid, for today in David’s city a Savior is born, who is Christ the Lord.',
    shots: [
      {
        i2v: true,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Luminous golden heavenly light streaming from the night sky onto the Bethlehem hillside as Caleb (5-year-old boy, chestnut-brown hair, cream tunic, olive vest) and young shepherds gaze upward with joyful peaceful awe.',
        motion:
          'Warm golden heavenly light shimmers gently through the night sky as Caleb smiles in peaceful wonder.',
      },
      {
        i2v: false,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Caleb and the friendly gray donkey hurrying joyfully down a lantern-lit cobblestone path toward Bethlehem under the glowing star.',
        motion: 'Gentle cinema pull-back along the lantern path.',
      },
    ],
  },
  {
    number: 4,
    title: 'Kneeling Beside the Manger in Peace',
    narration:
      'Inside a quiet stone stable smelling of sweet hay, Caleb tiptoed softly past the gentle ox and knelt beside the wooden manger, where baby Jesus slept wrapped in clean cloths in perfect peace.',
    shots: [
      {
        i2v: true,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Inside a warm golden lantern-lit stone stable in Bethlehem, Mary and Joseph watching lovingly over baby Jesus sleeping peacefully wrapped in white cloths in a hay-filled wooden manger, while 5-year-old Caleb (chestnut-brown hair, cream tunic, olive vest) kneels reverently nearby with his little gray donkey.',
        motion:
          'Soft golden lantern light flickers warmly inside the peaceful stable as Caleb kneels with folded hands and a gentle smile.',
      },
      {
        i2v: false,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Close warm storybook shot of Caleb smiling softly with wonder beside the sleeping lambs in the golden glow of the Bethlehem stable.',
        motion: 'Slow warm push-in on Caleb peaceful smile.',
      },
    ],
  },
  {
    number: 5,
    title: 'Carrying God’s Light Home',
    narration:
      'As dawn painted the hills in gold, Caleb carried that joyful promise all the way home: wherever he goes, God’s love shines over him, and Grandma and Grandpa are cheering him on.',
    shots: [
      {
        i2v: true,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Warm golden sunrise over the hills of Bethlehem as 5-year-old Caleb (chestnut-brown hair, cream tunic, olive vest) hugs his friendly gray donkey with a beaming joyful smile.',
        motion: 'Caleb hugs the friendly little donkey happily as golden morning sunlight rises behind them.',
      },
      {
        i2v: false,
        prompt:
          '3D Pixar and Disney animated storybook widescreen shot (no text): Cozy Christmas morning living room where a glowing storybook sits open beside a decorated Christmas tree with warm fairy lights.',
        motion: 'Gentle cinema pull-back on cozy Christmas morning warmth.',
      },
    ],
  },
];

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsa-samples-'));
  console.log('[bsa-samples] Resuming real showcase media build in', workDir);

  // 1. Reuse Caleb 3D character sheet & poster from R2
  let char3dBuf = await tryGetR2('samples/bsa/caleb-3d.png');
  if (!char3dBuf) {
    const realBuf = fs.readFileSync(path.join(OUT_DIR, 'caleb-real.jpg'));
    char3dBuf = await imageEdit({
      prompt:
        'Transform this exact 5-year-old boy into a heartwarming 3D Pixar and Disney animated storybook movie character portrait, preserving his exact chestnut-brown hair, expressive brown eyes, rosy skin tone, and joyful smile, wearing a cream knit tunic under a soft olive shepherd vest. Warm golden bokeh starlight background, no text.',
      images: [realBuf],
      size: '1024x1024',
      quality: 'medium',
    });
    await putR2('samples/bsa/caleb-3d.png', char3dBuf, 'image/png');
  } else {
    console.log('[bsa-samples] Reusing samples/bsa/caleb-3d.png from R2');
  }

  // 2. Reuse Score Bed & Caleb Blessing Song from R2
  const scoreMp3 = path.join(workDir, 'biblical-score-bed.mp3');
  let scoreBuf = await tryGetR2('samples/bsa/biblical-score-bed.mp3');
  if (!scoreBuf) {
    ({ buffer: scoreBuf } = generateCustomSongViaTreg({
      promptText:
        'Purely instrumental, no vocals: warm, tender, uplifting acoustic-orchestral storybook film underscore with gentle harp, fingerpicked acoustic guitar, warm strings, and soft piano in C major.',
      outMp3Path: scoreMp3,
    }));
    await putR2('samples/bsa/biblical-score-bed.mp3', scoreBuf, 'audio/mpeg');
  } else {
    fs.writeFileSync(scoreMp3, scoreBuf);
    console.log('[bsa-samples] Reusing samples/bsa/biblical-score-bed.mp3 from R2');
  }

  const blessingMp3 = path.join(workDir, 'caleb-blessing-song.mp3');
  let blessingBuf = await tryGetR2('samples/bsa/caleb-blessing-song.mp3');
  if (!blessingBuf) {
    ({ buffer: blessingBuf } = generateCustomSongViaTreg({
      promptText:
        'Heartwarming acoustic folk-worship family blessing lullaby with clear, warm, tender human vocals, fingerpicked acoustic guitar, soft piano, and gentle strings. Lyrics:\n' +
        CALEB_LYRICS,
      outMp3Path: blessingMp3,
    }));
    await putR2('samples/bsa/caleb-blessing-song.mp3', blessingBuf, 'audio/mpeg');
  } else {
    fs.writeFileSync(blessingMp3, blessingBuf);
    console.log('[bsa-samples] Reusing samples/bsa/caleb-blessing-song.mp3 from R2');
  }

  // 3. Two Verbatim WEB Scripture Songs for Club & Verse Cards
  await ensureVerbatimScriptureSong({
    r2Key: 'samples/bsa/psalm-23-verbatim-web.mp3',
    workDir,
    scorePath: scoreMp3,
    styleDesc:
      'Peaceful acoustic folk-worship song with gentle warm lead vocals, fingerpicked acoustic guitar, cello, and soft piano.',
    stanzasText: [
      'Verse 1:',
      'Yahweh is my shepherd, I shall lack nothing.',
      'He makes me lie down in green pastures.',
      'He leads me beside still waters.',
      'He restores my soul.',
      'He guides me in the paths of righteousness for his name’s sake.',
      '',
      'Verse 2:',
      'Even though I walk through the valley of the shadow of death,',
      'I will fear no evil, for you are with me.',
      'Your rod and your staff, they comfort me.',
      '',
      'Chorus:',
      'You prepare a table before me in the presence of my enemies.',
      'You anoint my head with oil. My cup runs over.',
      'Surely goodness and loving kindness shall follow me all the days of my life,',
      'And I will dwell in Yahweh’s house forever.',
    ].join('\n'),
    fullVerbatimPlain:
      'Yahweh is my shepherd: I shall lack nothing. He makes me lie down in green pastures. He leads me beside still waters. He restores my soul. He guides me in the paths of righteousness for his name’s sake. Even though I walk through the valley of the shadow of death, I will fear no evil, for you are with me. Your rod and your staff, they comfort me. You prepare a table before me in the presence of my enemies. You anoint my head with oil. My cup runs over. Surely goodness and loving kindness shall follow me all the days of my life, and I will dwell in Yahweh’s house forever.',
  });

  await ensureVerbatimScriptureSong({
    r2Key: 'samples/bsa/luke-2-verbatim-web.mp3',
    workDir,
    scorePath: scoreMp3,
    styleDesc:
      'Radiant acoustic Christmas folk-worship song with warm vocal harmonies, acoustic guitar, soft piano, and strings.',
    stanzasText: [
      'Verse 1:',
      'The angel said to them, Don’t be afraid,',
      'For behold, I bring you good news of great joy which will be to all the people.',
      'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.',
      '',
      'Verse 2:',
      'This is the sign to you:',
      'You will find a baby wrapped in strips of cloth, lying in a feeding trough.',
      '',
      'Chorus:',
      'Suddenly, there was with the angel a multitude of the heavenly army praising God, and saying,',
      'Glory to God in the highest, on earth peace, good will toward men.',
    ].join('\n'),
    fullVerbatimPlain:
      'The angel said to them, Don’t be afraid, for behold, I bring you good news of great joy which will be to all the people. For there is born to you today, in David’s city, a Savior, who is Christ the Lord. This is the sign to you: you will find a baby wrapped in strips of cloth, lying in a feeding trough. Suddenly, there was with the angel a multitude of the heavenly army praising God, and saying, Glory to God in the highest, on earth peace, good will toward men.',
  });

  // 4. Render Full 5-Chapter 720p24 Sample Movie: Caleb: The Star of Bethlehem
  console.log('[bsa-samples] Rendering 5-chapter sample movie scenes & Seedance 720p animations...');
  const chapterClips = [];
  const chapterNarrations = [];
  const firstSceneBuffers = [];

  for (const ch of SAMPLE_CHAPTERS) {
    const voiceBuf = await synthesizeNarration(ch.narration);
    const localVoice = path.join(workDir, `ch_${ch.number}.mp3`);
    fs.writeFileSync(localVoice, voiceBuf);
    const voiceDur = probeDurationSec(localVoice);
    const totalDur = voiceDur + 0.9;

    const paddedWav = path.join(workDir, `ch_${ch.number}_pad.wav`);
    execFileSync(
      FFMPEG,
      ['-y', '-i', localVoice, '-af', 'adelay=450|450,apad=pad_dur=0.45', '-ar', '44100', '-ac', '2', paddedWav],
      { stdio: 'ignore' }
    );
    chapterNarrations.push(paddedWav);

    const perShotDur = totalDur / ch.shots.length;
    for (let si = 0; si < ch.shots.length; si++) {
      const shot = ch.shots[si];
      const globalIdx = (ch.number - 1) * 2 + si;
      const r2ShotKey = `samples/bsa/caleb_shot_${globalIdx}.png`;
      let imgBuf = await tryGetR2(r2ShotKey);
      if (!imgBuf) {
        imgBuf = await generateSceneKeyframeBuffer({
          prompt: shot.prompt,
          referencePngBuffers: [char3dBuf],
          quality: 'medium',
        });
        await putR2(r2ShotKey, imgBuf, 'image/png');
      }
      const imgPath = path.join(workDir, `shot_${globalIdx}.png`);
      fs.writeFileSync(imgPath, imgBuf);
      if (si === 0) firstSceneBuffers.push(imgBuf);

      const shotMp4 = path.join(workDir, `shot_${globalIdx}.mp4`);
      const res = await animateShotToMp4({
        imagePath: imgPath,
        outMp4Path: shotMp4,
        durationSec: perShotDur,
        motionPrompt: shot.motion,
        shotIndex: globalIdx,
        useTregI2v: Boolean(shot.i2v),
      });
      console.log(`[bsa-samples] Shot ${globalIdx} (${res.mode}) ready`);
      chapterClips.push(shotMp4);
    }
  }

  // Save lightweight 9s muted hero preview loop to public/samples/studio-hero-loop.mp4
  const heroLoopPath = path.join(OUT_DIR, 'studio-hero-loop.mp4');
  const heroConcat = path.join(workDir, 'hero_concat.txt');
  fs.writeFileSync(
    heroConcat,
    [chapterClips[0], chapterClips[2], chapterClips[6]].filter(Boolean).map((p) => `file '${p}'`).join('\n')
  );
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      heroConcat,
      '-an',
      '-t',
      '9.5',
      '-vf',
      'scale=960:540,fps=24,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '25',
      '-movflags',
      '+faststart',
      heroLoopPath,
    ],
    { stdio: 'ignore' }
  );
  console.log('[bsa-samples] Wrote studio-hero-loop.mp4');

  const introPng = path.join(workDir, 'intro.png');
  renderCinemaTitlePng({
    bgPath: path.join(workDir, 'shot_0.png'),
    outPath: introPng,
    title: 'Caleb: The Star of Bethlehem',
    subtitle: 'From Grandma & Grandpa  ·  Luke 2:1-20',
  });
  const introMp4 = path.join(workDir, 'intro.mp4');
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-loop',
      '1',
      '-i',
      introPng,
      '-vf',
      'scale=1280:720,fps=24,fade=t=in:st=0:d=0.8,format=yuv420p',
      '-t',
      '4.0',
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

  const outroDur = 24.0;
  const outroPng = path.join(workDir, 'outro.png');
  renderCinemaTitlePng({
    bgPath: path.join(workDir, 'shot_8.png'),
    outPath: outroPng,
    title: 'Merry Christmas, Caleb! Walk in God’s light always.',
    subtitle: 'With All Our Love, Grandma & Grandpa  ·  Luke 2:11',
  });
  const outroMp4 = path.join(workDir, 'outro.mp4');
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-loop',
      '1',
      '-i',
      outroPng,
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

  const vidList = path.join(workDir, 'vids.txt');
  fs.writeFileSync(vidList, [introMp4, ...chapterClips, outroMp4].map((p) => `file '${p}'`).join('\n'));
  const silentMp4 = path.join(workDir, 'silent.mp4');
  execFileSync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', vidList, '-c', 'copy', silentMp4], {
    stdio: 'ignore',
  });
  const totalVidDur = probeDurationSec(silentMp4);

  const introSil = path.join(workDir, 'intro_sil.wav');
  execFileSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', '4.0', introSil], {
    stdio: 'ignore',
  });
  const audList = path.join(workDir, 'auds.txt');
  fs.writeFileSync(audList, [introSil, ...chapterNarrations].map((p) => `file '${p}'`).join('\n'));
  const voiceWav = path.join(workDir, 'voice.wav');
  execFileSync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', audList, '-c:a', 'pcm_s16le', voiceWav], {
    stdio: 'ignore',
  });
  const voiceDurFull = probeDurationSec(voiceWav);
  const songStartMs = Math.max(0, Math.round((voiceDurFull - 0.5) * 1000));

  const finalFilmPath = path.join(workDir, 'caleb-nativity-film.mp4');
  execFileSync(
    FFMPEG,
    [
      '-y',
      '-i',
      silentMp4,
      '-i',
      voiceWav,
      '-i',
      scoreMp3,
      '-i',
      blessingMp3,
      '-filter_complex',
      `[1:a]volume=1.18,apad=whole_dur=${totalVidDur.toFixed(2)}[vo];` +
        `[2:a]volume=0.15,afade=t=out:st=${Math.max(1, voiceDurFull - 1).toFixed(1)}:d=2.0,atrim=0:${totalVidDur.toFixed(2)}[bg];` +
        `[3:a]volume=0.85,afade=t=in:st=0:d=1.2,adelay=${songStartMs}|${songStartMs},atrim=0:${totalVidDur.toFixed(2)}[sg];` +
        `[vo][bg][sg]amix=inputs=3:duration=first:dropout_transition=2,afade=t=out:st=${(totalVidDur - 1.5).toFixed(2)}:d=1.5[aout]`,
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
      finalFilmPath,
    ],
    { stdio: 'ignore' }
  );
  await putR2('samples/bsa/caleb-nativity-film.mp4', fs.readFileSync(finalFilmPath), 'video/mp4');
  console.log(`[bsa-samples] Uploaded caleb-nativity-film.mp4 (${Math.round(totalVidDur)}s) to R2`);

  const sampleStorybookBuf = await generateStorybookPdf({
    title: 'Caleb: The Star of Bethlehem',
    subtitle: 'From Grandma & Grandpa · Luke 2:1-20',
    childName: 'Caleb',
    scriptureRef: 'Luke 2:1-20',
    memoryVerseRef: 'Luke 2:11 (WEB)',
    memoryVerseText: 'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.',
    songLyrics: CALEB_LYRICS,
    chapters: SAMPLE_CHAPTERS,
    sceneImageBuffers: firstSceneBuffers,
    dedication:
      'Merry Christmas, Caleb! May you always walk in God’s light and know how deeply you are loved. From Grandma & Grandpa',
  });
  await putR2('samples/bsa/caleb-storybook.pdf', sampleStorybookBuf, 'application/pdf');

  const sampleTicketBuf = await generateGiftTicketPdf({
    orderNumber: 'BSA-DEMO25',
    childName: 'Caleb',
    title: 'Caleb: The Star of Bethlehem',
    subtitle: 'A Christmas Keepsake Made With Love',
    scriptureRef: 'Luke 2:1-20',
    watchUrl: 'https://www.biblesaysabout.com/watch/demo-caleb',
    occasionLabel: 'Christmas Morning Gift',
    giftGiver: 'From Grandma & Grandpa',
    dedication:
      'Merry Christmas, Caleb! May you always walk in God’s light and know how deeply you are loved. From Grandma & Grandpa',
  });
  await putR2('samples/bsa/caleb-gift-ticket.pdf', sampleTicketBuf, 'application/pdf');

  console.log('[bsa-samples] ALL REAL SHOWCASE ASSETS COMPLETE!');
  fs.rmSync(workDir, { recursive: true, force: true });
}

main().catch((err) => {
  console.error('[bsa-samples] fatal:', err);
  process.exit(1);
});
