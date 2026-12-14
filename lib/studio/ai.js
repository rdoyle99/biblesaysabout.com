// Bible Storybook Film Studio generation pipeline:
// - gpt-4.1-mini child photo vision (age, hair, eyes, clothing)
// - gpt-image-2 3D Pixar/storybook character-sheet portraits (from photo OR 3-tap lookalike builder), 3 adjustments, and movie posters
// - gpt-4.1 faithful Bible-story chapter scripts + custom vocal blessing song lyrics (zero em dashes, zero invented Jesus dialogue, verbatim WEB Scripture fidelity)
// - whisper-1 voice dictation seeded with family names
// - gpt-4o-mini-tts warm storybook narration (fable voice)

import {
  getStoryConfig,
  getOccasionConfig,
  getTierConfig,
  buildLookalikeTraits,
} from './config.js';

const OPENAI = 'https://api.openai.com/v1';
const IMAGE_MODEL = 'gpt-image-2';

function apiKey() {
  const k = process.env.OPENAI_API_KEY;
  if (!k) throw new Error('Missing OPENAI_API_KEY');
  return k;
}

export function stripDashes(s) {
  if (typeof s !== 'string') return s;
  return s.replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,/g, ',');
}

function deepStrip(v) {
  if (typeof v === 'string') return stripDashes(v);
  if (Array.isArray(v)) return v.map(deepStrip);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepStrip(x)]));
  }
  return v;
}

async function openaiJson(path, body, timeoutMs = 115000) {
  const res = await fetch(`${OPENAI}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`OpenAI ${path} ${res.status}: ${t.slice(0, 300)}`);
  }
  return res;
}

async function chatJson({ model = 'gpt-4.1-mini', system, user, temperature = 0.65, maxTokens = 2400 }) {
  const res = await openaiJson('/chat/completions', {
    model,
    temperature,
    max_tokens: maxTokens,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  const j = await res.json();
  const txt = j.choices?.[0]?.message?.content || '{}';
  try {
    return deepStrip(JSON.parse(txt));
  } catch {
    throw new Error('Invalid JSON returned by writer');
  }
}

function dataUrl(buf, mime) {
  return `data:${mime || 'image/jpeg'};base64,${Buffer.from(buf).toString('base64')}`;
}

function sniffMime(buf, fallback = 'image/png') {
  if (!buf || buf.length < 4) return fallback;
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57) return 'image/webp';
  return fallback;
}

// ---------- Vision ----------

export async function recognizeChildFromImage(imageBuffer, mimeType = 'image/jpeg') {
  const out = await chatJson({
    model: 'gpt-4.1-mini',
    temperature: 0.2,
    maxTokens: 320,
    system:
      'You describe a child or family member in a photo for a warm 3D animated storybook illustrator. Reply JSON only: {"genderGuess":"boy"|"girl"|null,"ageGroup":"toddler"|"little"|"older","traits":string}. "traits" is one warm, flattering lowercase phrase of 10 to 20 words describing hairstyle, hair color, eye color, skin tone, smile, glasses if any, and shirt/sweater color. Never use em dashes.',
    user: [
      { type: 'text', text: 'Describe the main child or subject for a 3D animated storybook portrait.' },
      { type: 'image_url', image_url: { url: dataUrl(imageBuffer, mimeType), detail: 'low' } },
    ],
  });
  return {
    genderGuess: out.genderGuess === 'boy' || out.genderGuess === 'girl' ? out.genderGuess : null,
    ageGroup: ['toddler', 'little', 'older'].includes(out.ageGroup) ? out.ageGroup : 'little',
    traits: stripDashes(String(out.traits || 'warm smile, bright expressive eyes, cozy sweater').slice(0, 220)),
  };
}

// ---------- 3D Portraits & Movie Posters ----------

export async function imageGenerate({ prompt, size = '1024x1024', quality = 'medium' }) {
  const res = await openaiJson('/images/generations', { model: IMAGE_MODEL, prompt, size, quality, n: 1 }, 118000);
  const j = await res.json();
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) throw new Error('Image generation returned no data');
  return Buffer.from(b64, 'base64');
}

export async function imageEdit({ prompt, images, size = '1024x1024', quality = 'medium' }) {
  const fd = new FormData();
  fd.append('model', IMAGE_MODEL);
  fd.append('prompt', prompt);
  fd.append('size', size);
  fd.append('quality', quality);
  images.filter(Boolean).forEach((buf, i) => {
    const mime = sniffMime(buf);
    const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
    fd.append('image[]', new Blob([buf], { type: mime }), `ref${i}.${ext}`);
  });
  const res = await fetch(`${OPENAI}/images/edits`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: fd,
    signal: AbortSignal.timeout(118000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`OpenAI /images/edits ${res.status}: ${t.slice(0, 300)}`);
  }
  const j = await res.json();
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) throw new Error('Image edit returned no data');
  return Buffer.from(b64, 'base64');
}

const STYLE =
  'Warm Pixar and Disney 3D feature-animation storybook style, high-end cinema CG render, soft golden lantern rim lighting, expressive bright eyes, gentle wholesome proportions, rich fabric and hair detail, shallow depth of field.';
const NO_TEXT = 'Absolutely no text, letters, logos, watermarks, or captions anywhere in the image.';

export async function drawCharacterPortrait({
  name,
  role = 'Star',
  traits,
  lookalike,
  photoBuffer,
  storySlug = 'nativity',
}) {
  const story = getStoryConfig(storySlug);
  const desc = traits || buildLookalikeTraits(lookalike);
  const subject = `${name || 'the child'} (${role}), ${desc}, dressed in a cozy timeless storybook tunic over soft knit layers suitable for a gentle biblical adventure`;
  const likeness = photoBuffer
    ? 'Match the real child or person in the reference photo faithfully: preserve their exact hairstyle and hair color, skin tone, eye color, face shape, smile, and glasses if worn, translated into an adorable flattering 3D animated movie hero.'
    : 'Create a charming, instantly lovable 3D animated character matching every physical detail described.';

  const visualPrompt = [
    `A waist-up 3D animated movie character portrait of ${subject}.`,
    STYLE,
    likeness,
    `Warm joyful expression looking toward the viewer. Softly blurred golden background inspired by ${story.settingHint}.`,
    'Centered square portrait frame.',
    NO_TEXT,
  ]
    .filter(Boolean)
    .join(' ');

  const pngBuffer = photoBuffer
    ? await imageEdit({ prompt: visualPrompt, images: [photoBuffer], size: '1024x1024' })
    : await imageGenerate({ prompt: visualPrompt, size: '1024x1024' });

  return { pngBuffer, visualPrompt, traitsUsed: desc };
}

export async function adjustCharacterPortrait({
  currentPngBuffer,
  originalPhotoBuffer,
  name,
  adjustText,
}) {
  const prompt = [
    `Edit the first image, a 3D animated storybook character portrait of ${name || 'the child'}.`,
    `Apply ONLY this requested adjustment: "${stripDashes(String(adjustText || '').slice(0, 400))}".`,
    'Keep everything else identical: same character identity, pose, framing, lighting, and warm 3D animated feature-film style.',
    originalPhotoBuffer
      ? 'The second image is the real-life reference photo: stay true to their likeness except for the requested change.'
      : '',
    NO_TEXT,
  ]
    .filter(Boolean)
    .join(' ');

  const pngBuffer = await imageEdit({
    prompt,
    images: [currentPngBuffer, originalPhotoBuffer].filter(Boolean),
    size: '1024x1024',
  });
  return { pngBuffer };
}

export async function drawMoviePoster({
  childName,
  title,
  subtitle,
  storySlug = 'nativity',
  characterBuffers = [],
  traits = '',
}) {
  const story = getStoryConfig(storySlug);
  const hero = (childName || 'Caleb').trim();
  const t = stripDashes(title || `${hero}: ${story.posterSuffix}`);
  const st = stripDashes(subtitle || 'A Family Keepsake Storybook Film');

  const prompt = [
    'An authentic theatrical vertical movie poster for a heartwarming 3D animated biblical storybook feature film.',
    characterBuffers.length
      ? `Feature the exact child character from the reference portrait front and center as the young witness hero (keep their exact face, hair, skin tone, and outfit), inside ${story.settingHint}.`
      : `Feature ${hero}, ${traits || 'a joyful young child in a warm storybook tunic'}, front and center inside ${story.settingHint}.`,
    STYLE,
    `At the top, render the movie title "${t}" in warm golden 3D storybook serif lettering, spelled accurately.`,
    `At the bottom, render "${st}" in clean cinema billing lettering, spelled accurately.`,
    'Reverent, joyful, luminous atmosphere. No studio logos, no rating boxes, no extra text.',
  ].join(' ');

  const pngBuffer = characterBuffers.length
    ? await imageEdit({ prompt, images: characterBuffers.slice(0, 3), size: '1024x1536' })
    : await imageGenerate({ prompt, size: '1024x1536' });

  return { pngBuffer, title: t, subtitle: st };
}

// ---------- Faithful Bible Story Scripts & Custom Blessing Song Lyrics ----------

export function chapter1TeaserFallback(answers = {}) {
  const child = answers.childName || 'Your child';
  const story = getStoryConfig(answers.storySlug);
  if (story.id === 'noah') {
    return `As warm morning sunlight spilled across the great timber deck, ${child} stepped up the wooden ramp beside Noah while two gentle giraffes bowed their long necks to say hello. Soon the first raindrops tapped on the roof, and God's big promise was about to shine.`;
  }
  if (story.id === 'david') {
    return `Beside a clear bubbling brook in the golden hills of Judah, ${child} knelt next to young shepherd David and counted five smooth stones in the sunlight. Everyone else in the valley looked at the giant's shadow, yet David smiled because he knew the battle belonged to the Lord.`;
  }
  if (story.id === 'daniel') {
    return `By an open window glowing with evening candlelight, ${child} folded hands alongside faithful Daniel to thank God with a quiet, brave heart. That very night, a soft golden angel light filled the stone den and turned every lion into a gentle, sleepy friend.`;
  }
  return `High on the quiet hills outside Bethlehem, ${child} held a warm golden lantern beside a friendly little donkey when the brightest star in the night sky suddenly lit the path below. Good news of great joy had arrived for the whole world.`;
}

function storyFacts(answers = {}) {
  const story = getStoryConfig(answers.storySlug);
  const occ = getOccasionConfig(answers.occasion);
  const traits = answers.childTraits || buildLookalikeTraits(answers.lookalike);
  const giver = answers.giftGiver || occ.defaultGiver;
  const childName = (answers.childName || 'Caleb').trim();
  const dedication =
    answers.dedication ||
    occ.dedicationTemplate(childName, giver);

  return {
    childName,
    childGender: answers.childGender || answers.lookalike?.gender || 'child',
    childTraits: traits,
    coStar: answers.coStarName ? `${answers.coStarName} (${answers.coStarRole || 'family'})` : '',
    storyId: story.id,
    storyTitle: story.title,
    scriptureRef: story.scriptureRef,
    memoryVerseRef: answers.verseRef || story.memoryVerseRef,
    memoryVerseText: answers.verseText || story.memoryVerseText,
    biblicalGuardrails: story.biblicalGuardrails,
    settingHint: story.settingHint,
    occasion: occ.label,
    giftGiver: giver,
    favoriteDetail: answers.favoriteDetail || '',
    dedication,
  };
}

// Enforce theological hard rule: never allow invented unscriptural spoken quotes attributed to Jesus.
const UNSAFE_JESUS_DIALOGUE_RE = /jesus\s+(said|spoke|whispered|told|replied|answered)[^.!?]*["“]/i;

function sanitizeBiblicalScript(raw, { chapters, answers }) {
  const f = storyFacts(answers);
  const story = getStoryConfig(answers.storySlug);

  const chs = (Array.isArray(raw.chapters) ? raw.chapters : []).slice(0, chapters).map((c, i) => {
    let narration = stripDashes(String(c.narration || '').trim());
    // Strip any accidental unscriptural spoken dialogue for Jesus
    if (UNSAFE_JESUS_DIALOGUE_RE.test(narration)) {
      narration = narration.replace(/["“][^"”]*["”]/g, '').replace(/\s+/g, ' ').trim();
    }
    const shots = (Array.isArray(c.shots) ? c.shots : []).slice(0, 2).map((s, j) => ({
      shotIndex: j,
      visualPrompt: stripDashes(String(s.visualPrompt || s.prompt || '').trim()),
      prompt: stripDashes(String(s.visualPrompt || s.prompt || '').trim()),
      motionPrompt: stripDashes(String(s.motionPrompt || 'gentle slow cinema push in with warm lantern glow').trim()),
    }));
    while (shots.length < 2) {
      const vp = `16:9 3D animated storybook frame of ${f.childName} (${f.childTraits}) inside ${story.settingHint}, warm golden rim lighting, no text`;
      shots.push({ shotIndex: shots.length, visualPrompt: vp, prompt: vp, motionPrompt: 'gentle slow dolly in' });
    }
    return {
      number: i + 1,
      title: stripDashes(String(c.title || story.defaultChapters[i] || `Chapter ${i + 1}`).trim()),
      narration,
      shots,
    };
  });

  if (chs.length < chapters) {
    throw new Error(`Writer returned ${chs.length} of ${chapters} chapters`);
  }

  return deepStrip({
    title: String(raw.title || `${f.childName}: ${story.posterSuffix}`).trim(),
    subtitle: String(raw.subtitle || `${f.giftGiver} · ${story.scriptureRef}`).trim(),
    scriptureRef: story.scriptureRef,
    memoryVerseRef: f.memoryVerseRef,
    memoryVerseText: f.memoryVerseText,
    dedication: String(f.dedication || raw.dedication || '').trim(),
    songLyrics: String(raw.songLyrics || '').trim(),
    chapters: chs,
  });
}

const SCRIPT_SYSTEM = (chapters) =>
  `You are the head story writer at a beloved Christian 3D animated family film studio creating a reverent, joyful personalized Bible storybook film starring a real child as a young witness and helper inside a classic Bible story.
Reply with JSON only:
{"title":string,"subtitle":string,"dedication":string,"songLyrics":string,"chapters":[{"number":int,"title":string,"narration":string,"shots":[{"shotIndex":0,"visualPrompt":string,"motionPrompt":string},{"shotIndex":1,"visualPrompt":string,"motionPrompt":string}]}]}

Hard Theological & Copy Rules:
1. Write EXACTLY ${chapters} chapters, each with EXACTLY 2 shots.
2. NEVER invent unscriptural dialogue for Jesus and NEVER alter Scripture text. Jesus never speaks fictional lines; any Scripture words quoted in narration or song MUST match the provided World English Bible (WEB) memory verse faithfully.
3. Stay 100% faithful to the canonical biblical account and guardrails provided. The child experiences the true biblical event with wonder, kindness, and faith alongside the biblical figures without replacing the biblical hero or changing biblical truth.
4. narration: 28 to 38 words per chapter, warm, musical, gentle aloud for ages 2 to 10 and touching for parents and grandparents. Weave in the child's first name naturally and land the final chapter on God's promise and the family's love.
5. visualPrompt: one rich descriptive sentence for a 16:9 3D animated feature-film frame. Restate the child's name and exact visual traits (${chapters} chapters must keep the exact same hair, skin tone, eye color, and outfit) in every shot where they appear. Absolutely no text or letters in frame.
6. motionPrompt: gentle 5-second camera and character motion (for example "camera glides slowly forward as Caleb smiles and lifts his warm golden lantern under the starry Bethlehem sky").
7. songLyrics: a heartwarming custom Vocal Blessing & Scripture Song (Verse 1, Chorus, Verse 2, Chorus) singing the child's first name, referencing who gave the gift (such as Grandma and Grandpa or Mom and Dad), and weaving the exact words of the memory verse + Numbers 6:24-26 ("The Lord bless you and keep you") into the chorus.
8. NEVER use em dashes or en dashes anywhere. Use commas, periods, or colons.
9. NEVER mention "AI", technology, or prompts anywhere.`;

export async function generateMovieScript(order) {
  const answers = order?.answers_json || order?.answers || {};
  const tier = getTierConfig(order?.tier_id || order?.tierId);
  const facts = storyFacts(answers);
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await chatJson({
        model: 'gpt-4.1',
        temperature: 0.7,
        maxTokens: 6500,
        system: SCRIPT_SYSTEM(tier.chapters),
        user: `Write the ${tier.chapters}-chapter personalized 3D Bible storybook film (${tier.minutes}) from these family and Scripture details:\n${JSON.stringify(facts, null, 2)}`,
      });
      return sanitizeBiblicalScript(raw, { chapters: tier.chapters, answers });
    } catch (err) {
      lastErr = err;
      console.error('[studio-ai] script attempt failed:', err.message);
    }
  }
  throw lastErr;
}

export async function reviseMovieScript(script, comment, order) {
  const answers = order?.answers_json || {};
  const chapters = Array.isArray(script?.chapters)
    ? script.chapters.length
    : getTierConfig(order?.tier_id).chapters;
  const raw = await chatJson({
    model: 'gpt-4.1',
    temperature: 0.55,
    maxTokens: 6500,
    system: `${SCRIPT_SYSTEM(chapters)}\nYou are revising an existing family Bible movie script. Apply the family's requested edit warmly while preserving 100% biblical faithfulness, zero invented dialogue for Jesus, and zero em dashes.`,
    user: `Family details:\n${JSON.stringify(storyFacts(answers), null, 2)}\n\nCurrent script:\n${JSON.stringify(script)}\n\nFamily change request:\n${String(comment).slice(0, 1800)}`,
  });
  return sanitizeBiblicalScript(raw, { chapters, answers });
}

// ---------- Audio Dictation & Storybook Voiceover ----------

export async function transcribeAudio(audioBuffer, filename = 'audio.webm', hintNames = []) {
  const fd = new FormData();
  fd.append('model', 'whisper-1');
  fd.append('language', 'en');
  const names = (hintNames || []).filter(Boolean).slice(0, 10);
  fd.append(
    'prompt',
    `A parent or grandparent dictating a loving Christian blessing or dedication for a child's Bible storybook film.${names.length ? ` Names: ${names.join(', ')}.` : ''}`
  );
  const ext = (filename.split('.').pop() || 'webm').toLowerCase();
  const typeMap = {
    webm: 'audio/webm',
    mp4: 'audio/mp4',
    m4a: 'audio/mp4',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
  };
  fd.append('file', new Blob([audioBuffer], { type: typeMap[ext] || 'application/octet-stream' }), filename);
  const res = await fetch(`${OPENAI}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: fd,
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`Audio transcription ${res.status}: ${t.slice(0, 200)}`);
  }
  const j = await res.json();
  return { text: stripDashes(String(j.text || '').trim()) };
}

export async function synthesizeNarration(text) {
  const res = await openaiJson(
    '/audio/speech',
    {
      model: 'gpt-4o-mini-tts',
      voice: 'fable',
      instructions:
        'Warm, loving, reverent classic storybook narrator reading a cherished Bible adventure aloud to a family by the fireplace. Natural human warmth, gentle wonder, unhurried cadence.',
      input: stripDashes(String(text || '')).slice(0, 4000),
      response_format: 'mp3',
    },
    90000
  );
  return Buffer.from(await res.arrayBuffer());
}
