// Shared Bible Storybook Film Studio + Verbatim Scripture Songs Club configuration.
// Zero em dashes anywhere. Zero "AI" marketing language. Faithful Scripture grounding.

export const STUDIO_BRAND = 'Bible Says About Storybook Studio';

export const BIBLE_STORIES = [
  {
    id: 'nativity',
    shortLabel: 'The First Christmas',
    title: 'The First Christmas & Star of Bethlehem',
    posterSuffix: 'The Star of Bethlehem',
    scriptureRef: 'Luke 2:1-20',
    memoryVerseRef: 'Luke 2:11 (WEB)',
    memoryVerseText:
      'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.',
    oneLiner:
      'Follow the bright star to Bethlehem alongside a gentle donkey and the young shepherds to welcome the newborn Savior.',
    settingHint:
      'starry Bethlehem hills at twilight, warm golden lantern light glowing from a peaceful stone manger stable, friendly fluffy sheep and a sweet gray donkey',
    biblicalGuardrails:
      'Anchor every scene faithfully to Luke 2:1-20. The child walks beside a young shepherd friend and a gentle donkey following the star and hearing the angels announce good news of great joy in Luke 2:10-14, then kneels reverently by the manger where baby Jesus sleeps peacefully with Mary and Joseph. Baby Jesus does not speak.',
    defaultChapters: [
      'A Quiet Night on the Shepherd Hills',
      'The Brightest Star Above Bethlehem',
      'Good News of Great Joy in the Sky',
      'Following the Lantern Path to the Stable',
      'Kneeling Beside the Manger in Peace',
      'Carrying the Light Home Together',
    ],
    thumbUrl: '/samples/story-nativity.jpg',
    badge: 'Top Christmas Gift',
  },
  {
    id: 'noah',
    shortLabel: "Noah's Ark",
    title: "Aboard Noah's Ark & The Rainbow Promise",
    posterSuffix: "Aboard Noah's Ark",
    scriptureRef: 'Genesis 6:9-9:17',
    memoryVerseRef: 'Genesis 9:13 (WEB)',
    memoryVerseText:
      'I set my rainbow in the cloud, and it will be for a sign of a covenant between me and the earth.',
    oneLiner:
      'Help Noah welcome the animals two by two aboard the great wooden ark and watch God paint His rainbow promise across the sky.',
    settingHint:
      'warm sunlit wooden deck of Noah’s great timber ark surrounded by friendly giraffes, elephants, doves, and lambs, opening into a radiant rainbow over green hills',
    biblicalGuardrails:
      'Anchor every scene faithfully to Genesis 6-9. The child helps Noah’s family carry fresh hay and sing to the gentle animals two by two inside the warm timber ark during the rain, watches the white dove return with a fresh olive leaf (Genesis 8:11), and celebrates God’s rainbow covenant promise.',
    defaultChapters: [
      'Hammering Timber in the Morning Sun',
      'Two by Two Up the Great Wooden Ramp',
      'Safe and Warm Inside While the Rain Falls',
      'A White Dove and a Fresh Olive Leaf',
      'Stepping Out Onto Green Hills',
      'The Rainbow Promise Across the Sky',
    ],
    thumbUrl: '/samples/story-noah.jpg',
    badge: 'Ages 2-8 Favorite',
  },
  {
    id: 'david',
    shortLabel: 'David & Goliath',
    title: 'Young Shepherd & David vs. Goliath',
    posterSuffix: 'Courage in the Valley',
    scriptureRef: '1 Samuel 17:1-50',
    memoryVerseRef: '1 Samuel 17:47 (WEB)',
    memoryVerseText:
      'For the battle is Yahweh’s, and he will give you into our hand.',
    oneLiner:
      'Stand beside young shepherd David at the brook of Elah and discover how trusting God is stronger than the tallest giant.',
    settingHint:
      'sun-drenched golden hills of Judah, a crystal-clear pebble brook in the Valley of Elah, shepherd harp and woven sling under warm afternoon cinema light',
    biblicalGuardrails:
      'Anchor every scene faithfully to 1 Samuel 17. Keep it completely warm, uplifting, and kid-safe (no gore). The child tends sheep beside young David as he plays his wooden harp, helps count five smooth brook stones at the stream (1 Samuel 17:40), watches David step forward declaring the battle belongs to the Lord, and celebrates as Goliath tumbles clumsily and courage wins the day.',
    defaultChapters: [
      'Songs on the Shepherd Hillside',
      'Carrying Bread to the Valley Camp',
      'Five Smooth Stones by the Clear Brook',
      'Standing Tall When Others Are Afraid',
      'Big Faith Beats a Giant Shadow',
      'A Song of Courage All the Way Home',
    ],
    thumbUrl: '/samples/story-david.jpg',
    badge: 'Courage & Faith',
  },
  {
    id: 'daniel',
    shortLabel: 'Daniel & the Lions',
    title: 'Daniel & The Friendly Lions',
    posterSuffix: 'The Night of Brave Prayer',
    scriptureRef: 'Daniel 6:1-23',
    memoryVerseRef: 'Daniel 6:22 (WEB)',
    memoryVerseText:
      'My God has sent his angel, and has shut the lions’ mouths, and they have not hurt me.',
    oneLiner:
      'Pray faithfully alongside Daniel as God sends His shining angel to turn fierce lions into gentle, sleepy guardians all night long.',
    settingHint:
      'warm candlelit window looking toward Jerusalem at sunset, transitioning to a serene moonlit stone den illuminated by soft golden angel light and gentle sleepy lions',
    biblicalGuardrails:
      'Anchor every scene faithfully to Daniel 6:1-23. Keep the lions friendly, plush, and peaceful once God’s golden angel light fills the den so young children feel comforted and brave, never scared. Highlight Daniel praying three times a day by his open window with thanksgiving (Daniel 6:10) and King Darius rejoicing at dawn.',
    defaultChapters: [
      'Three Prayers by the Open Window',
      'Standing True to God With a Calm Heart',
      'A Golden Light Inside the Stone Den',
      'Big Sleepy Lions Purring Through the Night',
      'Sunrise Joy When the Stone Rolls Back',
      'Brave Prayers Every Single Day',
    ],
    thumbUrl: '/samples/story-daniel.jpg',
    badge: 'Bedtime Peace',
  },
];

export const GIFT_OCCASIONS = [
  {
    id: 'christmas',
    label: 'Christmas Morning Gift',
    shortLabel: 'Christmas Gift',
    defaultGiver: 'From Grandma & Grandpa',
    defaultSubtitle: 'A Christmas Keepsake Made With Love',
    dedicationTemplate: (child, giver) =>
      `Merry Christmas, ${child}! May you always walk in God's light and know how deeply you are loved. ${giver}`,
  },
  {
    id: 'baptism',
    label: 'Baptism & Child Dedication',
    shortLabel: 'Baptism / Dedication',
    defaultGiver: 'From Your Godparents & Family',
    defaultSubtitle: 'A Baptism & Dedication Blessing',
    dedicationTemplate: (child, giver) =>
      `On your Baptism day, ${child}: may the Lord bless you, keep you, and shine His face upon you always. ${giver}`,
  },
  {
    id: 'birthday',
    label: 'Birthday Blessing Gift',
    shortLabel: 'Birthday Gift',
    defaultGiver: 'From Grandma & Grandpa',
    defaultSubtitle: 'A Birthday Story of Faith & Courage',
    dedicationTemplate: (child, giver) =>
      `Happy Birthday, ${child}! God made you wonderfully, and every year with you is an answered prayer. ${giver}`,
  },
  {
    id: 'sunday_school',
    label: 'Family Bible Time & Sunday School',
    shortLabel: 'Family / Sunday School',
    defaultGiver: 'From Mom & Dad',
    defaultSubtitle: 'A Family Storybook Premiere',
    dedicationTemplate: (child, giver) =>
      `For ${child}: may God's Word always feel alive, joyful, and close to your heart. ${giver}`,
  },
  {
    id: 'easter',
    label: 'Easter Morning Blessing',
    shortLabel: 'Easter Gift',
    defaultGiver: 'From Grandma & Grandpa',
    defaultSubtitle: 'An Easter Celebration of Hope',
    dedicationTemplate: (child, giver) =>
      `Happy Easter, ${child}! Rejoice in God's unfailing love and everlasting promise. ${giver}`,
  },
];

export const GIFT_GIVER_PRESETS = [
  'From Grandma & Grandpa',
  'From Mom & Dad',
  'From Nana & Papa',
  'From Aunt, Uncle & Godparents',
];

export const LOOKALIKE_OPTIONS = {
  genders: [
    { id: 'boy', label: 'Boy' },
    { id: 'girl', label: 'Girl' },
  ],
  ages: [
    { id: 'toddler', label: 'Ages 1-3', promptText: 'adorable 2-year-old toddler' },
    { id: 'little', label: 'Ages 4-6', promptText: 'bright-eyed 5-year-old child' },
    { id: 'older', label: 'Ages 7-10', promptText: 'cheerful 8-year-old child' },
  ],
  hair: [
    { id: 'golden_blonde', label: 'Golden Blonde', promptText: 'soft golden-blonde hair' },
    { id: 'warm_brown', label: 'Warm Brown', promptText: 'warm chestnut-brown hair' },
    { id: 'dark_curls', label: 'Dark Curls', promptText: 'bouncy dark-brown curly hair' },
    { id: 'auburn_red', label: 'Auburn / Red', promptText: 'warm copper-auburn hair' },
    { id: 'jet_black', label: 'Jet Black', promptText: 'smooth jet-black hair' },
    { id: 'braids', label: 'Braids / Twists', promptText: 'neat braided hair with warm texture' },
  ],
  skin: [
    { id: 'fair', label: 'Fair', swatch: '#FADEC9', promptText: 'fair rosy skin tone' },
    { id: 'light_warm', label: 'Light Warm', swatch: '#F1C6A7', promptText: 'light warm peach skin tone' },
    { id: 'olive_tan', label: 'Olive / Tan', swatch: '#D6A07A', promptText: 'warm golden-olive skin tone' },
    { id: 'rich_brown', label: 'Rich Brown', swatch: '#9E6643', promptText: 'rich warm brown skin tone' },
    { id: 'deep_brown', label: 'Deep Brown', swatch: '#5E3823', promptText: 'deep espresso-brown skin tone' },
  ],
  eyes: [
    { id: 'brown', label: 'Brown Eyes', promptText: 'warm expressive brown eyes' },
    { id: 'blue', label: 'Blue Eyes', promptText: 'bright sky-blue eyes' },
    { id: 'green_hazel', label: 'Green / Hazel', promptText: 'sparkling hazel-green eyes' },
  ],
  details: [
    { id: 'dimple_smile', label: 'Big Smile', promptText: 'joyful dimpled smile' },
    { id: 'freckles', label: 'Freckles', promptText: 'sweet sprinkle of nose freckles' },
    { id: 'glasses', label: 'Glasses', promptText: 'cute rounded eyeglasses' },
    { id: 'cozy_sweater', label: 'Cozy Sweater', promptText: 'cream cable-knit sweater' },
  ],
};

// Top-down 3-tier pricing matching verified conversion structure ($64.90 / $54.90 / $44.90)
export const PRICING_TIERS = [
  {
    id: 'heirloom',
    label: 'Family Heirloom Bundle',
    badge: 'Most Chosen by Grandparents & Parents',
    amountCents: 6490,
    priceLabel: '$64.90',
    oldWayCompare: '$115+ value vs $49 hardcover book with zero shipping wait',
    chapters: 6,
    minutes: '3 minutes',
    includesSong: true,
    includesStorybook: true,
    includesTicket: true,
    desc: 'Full 3-Minute 6-Chapter 3D Animated Bible Movie + Custom Vocal Blessing & Scripture Song MP3 + 12-Page Printable Illustrated Keepsake Storybook PDF + Narrated Dedication & Printable Golden Under-the-Tree Gift Ticket.',
    bullets: [
      'Full 3-minute 6-chapter 3D animated Bible movie (HD MP4 + Living-Room TV Premiere link)',
      'Custom Vocal Blessing & Scripture Song MP3 singing their name and Bible verse',
      '12-page Printable Illustrated Keepsake Storybook PDF featuring every scene',
      'Narrated Family Dedication & Printable Golden Under-the-Tree QR Gift Ticket',
    ],
  },
  {
    id: 'storybook',
    label: 'Movie + Printable Keepsake Book',
    badge: null,
    amountCents: 5490,
    priceLabel: '$54.90',
    oldWayCompare: 'Movie + 12-page illustrated picture book PDF',
    chapters: 5,
    minutes: '2.5 minutes',
    includesSong: false,
    includesStorybook: true,
    includesTicket: true,
    desc: 'Personalized 5-Chapter 3D Animated Bible Movie + 12-Page Printable Illustrated Keepsake Storybook PDF + Printable Golden Under-the-Tree Gift Ticket.',
    bullets: [
      'Personalized 5-chapter 3D animated Bible movie (HD MP4 + Living-Room TV Premiere link)',
      '12-page Printable Illustrated Keepsake Storybook PDF to read at bedtime',
      'Printable Golden Under-the-Tree QR Gift Ticket with your dedication',
    ],
  },
  {
    id: 'cinema',
    label: 'Classic 3D Movie Edition',
    badge: null,
    amountCents: 4490,
    priceLabel: '$44.90',
    oldWayCompare: 'Same price as a printed book, ready online for Christmas morning',
    chapters: 5,
    minutes: '2 minutes',
    includesSong: false,
    includesStorybook: false,
    includesTicket: true,
    desc: 'Personalized 5-Chapter 3D Animated Bible Movie + Printable Golden Under-the-Tree Gift Ticket.',
    bullets: [
      'Personalized 5-chapter 3D animated Bible movie (HD MP4 + Living-Room TV Premiere link)',
      'Printable Golden Under-the-Tree QR Gift Ticket with your dedication',
    ],
  },
];

export const SONG_OCCASIONS = [
  {
    id: 'encouragement',
    label: 'Comfort, Peace & Anxiety',
    shortLabel: 'Peace & Comfort',
    defaultVerseRef: 'Philippians 4:6-7 (WEB)',
    defaultVerseText:
      'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.',
    defaultGiver: 'With Love & Prayers',
    storyFallback: 'daniel',
  },
  {
    id: 'child_blessing',
    label: 'Child or Grandchild Blessing',
    shortLabel: 'Child / Grandchild',
    defaultVerseRef: 'Numbers 6:24-26 (WEB)',
    defaultVerseText:
      'Yahweh bless you, and keep you. Yahweh make his face to shine on you, and be gracious to you. Yahweh lift up his face toward you, and give you peace.',
    defaultGiver: 'From Grandma & Grandpa',
    storyFallback: 'nativity',
  },
  {
    id: 'love_marriage',
    label: 'Spouse, Marriage & Anniversary',
    shortLabel: 'Marriage & Love',
    defaultVerseRef: '1 Corinthians 13:4-7 (WEB)',
    defaultVerseText:
      'Love is patient and is kind. Love doesn’t envy. Love doesn’t brag, is not proud, doesn’t behave itself inappropriately, doesn’t seek its own way, is not provoked, takes no account of evil; doesn’t rejoice in unrighteousness, but rejoices with the truth; bears all things, believes all things, hopes all things, and endures all things.',
    defaultGiver: 'With All My Love',
    storyFallback: 'nativity',
  },
  {
    id: 'grief_healing',
    label: 'Grief, Healing & Strength',
    shortLabel: 'Healing & Strength',
    defaultVerseRef: 'Isaiah 41:10 (WEB)',
    defaultVerseText:
      'Don’t you be afraid, for I am with you. Don’t be dismayed, for I am your God. I will strengthen you. Yes, I will help you. Yes, I will uphold you with the right hand of my righteousness.',
    defaultGiver: 'Praying For You Always',
    storyFallback: 'david',
  },
  {
    id: 'birthday_milestone',
    label: 'Birthday, Baptism or Milestone',
    shortLabel: 'Birthday / Baptism',
    defaultVerseRef: 'Jeremiah 29:11 (WEB)',
    defaultVerseText:
      'For I know the thoughts that I think toward you, says Yahweh, thoughts of peace, and not of evil, to give you hope and a future.',
    defaultGiver: 'With Love & Joy',
    storyFallback: 'noah',
  },
  {
    id: 'christmas_gift',
    label: 'Christmas Keepsake Gift',
    shortLabel: 'Christmas Gift',
    defaultVerseRef: 'Luke 2:10-11 (WEB)',
    defaultVerseText:
      'Don’t be afraid, for behold, I bring you good news of great joy which will be to all the people. For there is born to you today, in David’s city, a Savior, who is Christ the Lord.',
    defaultGiver: 'Merry Christmas With Love',
    storyFallback: 'nativity',
  },
];

export const SONG_STYLES = [
  {
    id: 'warm_acoustic',
    label: 'Warm Acoustic Folk',
    desc: 'Fingerpicked acoustic guitar, soft cello, heartfelt vocal',
    musicHint:
      'Intimate warm acoustic Christian folk ballad at 78 BPM, fingerpicked steel-string acoustic guitar, gentle warm cello swells, tender heartfelt vocal singing with clear enunciation and emotional warmth',
  },
  {
    id: 'worship_piano',
    label: 'Worship Piano & Strings',
    desc: 'Modern worship piano, warm strings, lifting chorus',
    musicHint:
      'Modern acoustic Christian worship ballad at 76 BPM, resonant felt grand piano, lush soft string pad lifting into the chorus, sincere clear lead vocal with warm harmonies',
  },
  {
    id: 'country_gospel',
    label: 'Country Gospel Acoustic',
    desc: 'Nashville acoustic guitar, soft steel, sincere vocal',
    musicHint:
      'Warm acoustic Nashville country gospel ballad at 82 BPM, gentle strummed acoustic guitar, subtle warm pedal steel, honest heartfelt Southern gospel vocal with crystal clear lyrics',
  },
  {
    id: 'gentle_lullaby',
    label: 'Gentle Blessing Lullaby',
    desc: 'Soft harp, warm piano, peaceful tender vocal',
    musicHint:
      'Peaceful acoustic Christian lullaby and blessing song at 70 BPM, soft harp arpeggios, warm piano chords, soothing tender vocal singing softly and clearly',
  },
];

export const SONG_TIERS = [
  {
    id: 'song_only',
    label: 'Full Personalized Bible Song',
    amountCents: 2490,
    priceLabel: '$24.90',
    chapters: 0,
    includesSong: true,
    includesStorybook: false,
    includesTicket: true,
    desc: 'Instant unlock of your complete 3-minute personalized vocal Bible Prayer & Blessing Song (HD MP3 download + Private Price-Free Gift Listening Link + Printable Lyric & Scripture Keepsake Card).',
  },
  {
    id: 'song_plus_video',
    label: 'Full Song + 3D Bible Keepsake Video',
    amountCents: 5390,
    priceLabel: '$53.90',
    bumpAmountCents: 2900,
    chapters: 5,
    includesSong: true,
    includesStorybook: false,
    includesTicket: true,
    desc: 'Instant unlock of your complete 3-minute personalized vocal Bible Song MP3 & Gift Link right now, plus a matching 3D Animated Bible Keepsake Video (HD MP4 + Living-Room TV Premiere link + Printable Golden Gift Ticket).',
  },
];

export const STUDY_QUIZ_GOALS = [
  {
    id: 'peace_anxiety',
    label: 'Overcome Anxiety & Worry',
    shortLabel: 'Peace & Calm',
    topicSlug: 'anxiety',
    backupTopic: 'peace',
    defaultScope: 'psalms',
    defaultDays: 30,
    tagline: 'Daily Scripture promises for a calm mind and restful heart.',
  },
  {
    id: 'read_whole_bible',
    label: 'Read Through the Bible Consistently',
    shortLabel: 'Whole Bible Habit',
    topicSlug: 'wisdom',
    backupTopic: 'faith',
    defaultScope: 'bible',
    defaultDays: 365,
    tagline: 'A balanced day-by-day plan with every book and chapter mapped out.',
  },
  {
    id: 'strength_healing',
    label: 'Find Strength in a Hard Season',
    shortLabel: 'Strength & Hope',
    topicSlug: 'strength',
    backupTopic: 'comfort',
    defaultScope: 'gospels',
    defaultDays: 60,
    tagline: 'Steady encouragement anchored in the Psalms, Isaiah, and the Gospels.',
  },
  {
    id: 'family_kids',
    label: 'Build Faith With My Kids or Grandkids',
    shortLabel: 'Family & Kids',
    topicSlug: 'children',
    backupTopic: 'love',
    defaultScope: 'gospels',
    defaultDays: 90,
    tagline: 'Simple daily readings and memory verses the whole family can share.',
  },
  {
    id: 'marriage_relationships',
    label: 'Strengthen Marriage & Relationships',
    shortLabel: 'Marriage & Love',
    topicSlug: 'marriage',
    backupTopic: 'love',
    defaultScope: 'proverbs',
    defaultDays: 31,
    tagline: 'Biblical wisdom on patience, grace, forgiveness, and unity.',
  },
];

export const STUDY_TIERS = [
  {
    id: 'study_binder',
    label: 'Complete 66-Book Bible Study & Reading Binder',
    amountCents: 900,
    priceLabel: '$9.00',
    chapters: 0,
    includesSong: false,
    includesStorybook: false,
    includesTicket: false,
    includesKidsPack: false,
    desc: 'Instant printable 8-page PDF binder: personalized daily reading plan, complete 66-book master reference map with chapter/verse/reading-time checkboxes, curated SOAP verse-mapping study sheets, and a 30-day prayer & habit tracker.',
  },
  {
    id: 'study_bundle',
    label: 'Complete Study Binder + Kids & Family Bible Pack',
    amountCents: 2600,
    bumpAmountCents: 1700,
    priceLabel: '$26.00',
    chapters: 0,
    includesSong: false,
    includesStorybook: false,
    includesTicket: false,
    includesKidsPack: true,
    desc: 'Instant printable 8-page 66-Book Study & Reading Binder PLUS the 6-page Kids & Family Bible Activity Pack (12 cut-out Scripture memory flashcards, kids 66-book checklist, 12 family discussion prompts, and verified Bible trivia night pack with answer key).',
  },
];

export const ALL_TIERS = [...PRICING_TIERS, ...SONG_TIERS, ...STUDY_TIERS];

export function getStudyGoalConfig(id) {
  return STUDY_QUIZ_GOALS.find((g) => g.id === id) || STUDY_QUIZ_GOALS[0];
}

export function getSongOccasionConfig(id) {
  return SONG_OCCASIONS.find((o) => o.id === id) || SONG_OCCASIONS[0];
}

export function getSongStyleConfig(id) {
  return SONG_STYLES.find((s) => s.id === id) || SONG_STYLES[0];
}

export function matchSongContextForPage({ slug = '', label = '', returnPath = '', leadVerse = null } = {}) {
  const hay = `${slug} ${label} ${returnPath} ${leadVerse?.reference || ''}`.toLowerCase();
  let occasionId = 'encouragement';
  let styleId = 'warm_acoustic';

  if (/marriage|love|husband|wife|wedding|anniversary|romance|relationships/.test(hay)) {
    occasionId = 'love_marriage';
    styleId = 'warm_acoustic';
  } else if (/grief|death|loss|healing|sick|cancer|comfort|mourning|depression|sad|strength|courage|hard-times/.test(hay)) {
    occasionId = 'grief_healing';
    styleId = 'worship_piano';
  } else if (/child|children|parent|mother|father|grand|baby|kids|noah|david|daniel|caleb|sleep|bedtime/.test(hay)) {
    occasionId = 'child_blessing';
    styleId = 'gentle_lullaby';
  } else if (/baptism|birthday|blessing|dedication|new-beginnings|hope|future|graduation/.test(hay)) {
    occasionId = 'birthday_milestone';
    styleId = 'warm_acoustic';
  } else if (/christmas|bethlehem|nativity|advent|luke-2/.test(hay)) {
    occasionId = 'christmas_gift';
    styleId = 'warm_acoustic';
  }

  const occ = getSongOccasionConfig(occasionId);
  return {
    occasionId,
    styleId,
    occasion: occ,
    verseRef: leadVerse?.reference || occ.defaultVerseRef,
    verseText: leadVerse?.text || occ.defaultVerseText,
  };
}

export const CLUB_PLANS = [
  {
    id: 'trial_annual',
    label: '7-Day $1 Intro Pass (Then $39/year)',
    badge: 'Try Full Library for $1 Today',
    amountCents: 3900,
    introCents: 100,
    trialDays: 7,
    interval: 'year',
    priceLabel: '$1 for 7 days',
    afterPriceLabel: 'then $39/year ($3.25/mo)',
    monthlyEquivalent: '$3.25/mo',
    desc: 'Full 7-day access to all 52 Weekly 3D Animated Bible Story Episodes & Word-for-Word World English Bible (WEB) & KJV Scripture Songs for $1 today, then $39/year ($3.25/mo). Cancel anytime in one click.',
  },
  {
    id: 'annual',
    label: 'Annual Family & Reader Pass',
    badge: 'Save 67% ($3.25/mo)',
    amountCents: 3900,
    introCents: 0,
    trialDays: 0,
    interval: 'year',
    priceLabel: '$39/year',
    monthlyEquivalent: '$3.25/mo',
    desc: '52 Weekly 3D Animated Bible Story Episodes + Full Library of Word-for-Word World English Bible (WEB) & KJV Scripture Songs. Playable on any phone, TV, or shared with family.',
  },
  {
    id: 'monthly',
    label: 'Monthly Pass',
    badge: null,
    amountCents: 999,
    introCents: 0,
    trialDays: 0,
    interval: 'month',
    priceLabel: '$9.99/month',
    monthlyEquivalent: '$9.99/mo',
    desc: 'Weekly 3D Animated Bible Story Episodes + Word-for-Word Scripture Songs Library. Cancel in one click anytime.',
  },
];

// Real sample media hosted via R2 / public samples
export const SAMPLE_SHOWCASE = {
  heroLoopUrl: '/samples/studio-hero-loop.mp4',
  sampleMovieUrl: '/api/media/samples/bsa/caleb-nativity-film.mp4',
  samplePosterUrl: '/samples/caleb-poster.jpg',
  sampleRealPhotoUrl: '/samples/caleb-real.jpg',
  sample3dPortraitUrl: '/samples/caleb-3d.jpg',
  sampleBlessingSongUrl: '/api/media/samples/bsa/caleb-blessing-song.mp3',
  sampleBlessingSongTitle: "Caleb's Christmas Blessing (Luke 2:11 & Numbers 6:24-26)",
  verbatimSongs: [
    {
      id: 'psalm-23-web',
      title: 'Psalm 23:1-6 (Word-for-Word WEB)',
      reference: 'Psalm 23:1-6',
      translation: 'World English Bible (Verbatim)',
      audioUrl: '/api/media/samples/bsa/psalm-23-verbatim-web.mp3',
      durationLabel: '2:45',
      verbatimText:
        '1. Yahweh is my shepherd: I shall lack nothing. 2. He makes me lie down in green pastures. He leads me beside still waters. 3. He restores my soul. He guides me in the paths of righteousness for his name’s sake. 4. Even though I walk through the valley of the shadow of death, I will fear no evil, for you are with me. Your rod and your staff, they comfort me. 5. You prepare a table before me in the presence of my enemies. You anoint my head with oil. My cup runs over. 6. Surely goodness and loving kindness shall follow me all the days of my life, and I will dwell in Yahweh’s house forever.',
    },
    {
      id: 'luke-2-web',
      title: "Luke 2:10-14: The Angel's Good News (Word-for-Word WEB)",
      reference: 'Luke 2:10-14',
      translation: 'World English Bible (Verbatim)',
      audioUrl: '/api/media/samples/bsa/luke-2-verbatim-web.mp3',
      durationLabel: '2:20',
      verbatimText:
        '10. The angel said to them, “Don’t be afraid, for behold, I bring you good news of great joy which will be to all the people. 11. For there is born to you today, in David’s city, a Savior, who is Christ the Lord. 12. This is the sign to you: you will find a baby wrapped in strips of cloth, lying in a feeding trough.” 13. Suddenly, there was with the angel a multitude of the heavenly army praising God, and saying, 14. “Glory to God in the highest, on earth peace, good will toward men.”',
    },
  ],
};

export function getStoryConfig(storyId) {
  return BIBLE_STORIES.find((s) => s.id === storyId) || BIBLE_STORIES[0];
}

export function getOccasionConfig(occId) {
  return GIFT_OCCASIONS.find((o) => o.id === occId) || GIFT_OCCASIONS[0];
}

export function getTierConfig(tierId) {
  return ALL_TIERS.find((t) => t.id === tierId) || PRICING_TIERS[0];
}

export function getClubPlanConfig(planId) {
  return CLUB_PLANS.find((p) => p.id === planId) || CLUB_PLANS[0];
}

export function calculateOrderCents(tierId, discountCents = 0, isSiblingDiscount = false) {
  const tier = getTierConfig(tierId);
  let total = tier.amountCents;
  if (isSiblingDiscount) total = Math.round(total * 0.7);
  total = Math.max(990, total - Math.max(0, Number(discountCents) || 0));
  return total;
}

export function buildLookalikeTraits(lookalike = {}) {
  const gender = LOOKALIKE_OPTIONS.genders.find((g) => g.id === lookalike.gender)?.label?.toLowerCase() || 'child';
  const age = LOOKALIKE_OPTIONS.ages.find((a) => a.id === lookalike.age)?.promptText || 'bright-eyed 5-year-old child';
  const hair = LOOKALIKE_OPTIONS.hair.find((h) => h.id === lookalike.hair)?.promptText || 'warm brown hair';
  const skin = LOOKALIKE_OPTIONS.skin.find((s) => s.id === lookalike.skin)?.promptText || 'light warm skin tone';
  const eyes = LOOKALIKE_OPTIONS.eyes.find((e) => e.id === lookalike.eyes)?.promptText || 'warm brown eyes';
  const extraIds = Array.isArray(lookalike.details) ? lookalike.details : ['dimple_smile', 'cozy_sweater'];
  const details = extraIds
    .map((id) => LOOKALIKE_OPTIONS.details.find((d) => d.id === id)?.promptText)
    .filter(Boolean)
    .join(', ');
  return `${age} (${gender}) with ${skin}, ${hair}, ${eyes}${details ? `, ${details}` : ''}`;
}

// Context-matched routing from any of biblesaysabout.com's 1,000+ organic pages into the right story & occasion!
export function matchStoryContextForPage({ slug = '', label = '', returnPath = '', leadVerse = null } = {}) {
  const hay = `${slug} ${label} ${returnPath} ${leadVerse?.reference || ''}`.toLowerCase();

  let storyId = 'nativity';
  let occasionId = 'sunday_school';
  let angle = 'default';

  if (/baptism|dedication|born-again|holy-spirit|water/.test(hay)) {
    storyId = 'nativity';
    occasionId = 'baptism';
    angle = 'baptism';
  } else if (/noah|ark|flood|rainbow|creation|animals|dinosaurs|pentateuch|genesis/.test(hay)) {
    storyId = 'noah';
    angle = 'noah';
  } else if (/goliath|david|kings-of-israel|judges|strength|courage|fear-not|protection|armor-of-god|psalm/.test(hay)) {
    storyId = 'david';
    angle = 'david';
  } else if (/daniel|lion|prophets|major-and-minor-prophets|prayer|anxiety|peace|sleep|trust|faith|angels/.test(hay)) {
    storyId = 'daniel';
    angle = 'daniel';
  } else if (/reading-plan|how-long-does-it-take|how-long-is-the-bible|statistics|by-the-numbers/.test(hay)) {
    storyId = 'nativity';
    occasionId = 'sunday_school';
    angle = 'reading_plan';
  } else if (/jesus|bethlehem|christmas|miracles|parables|new-testament|apostles|joy|light|love/.test(hay)) {
    storyId = 'nativity';
    angle = 'nativity';
  } else if (/old-testament/.test(hay)) {
    storyId = 'noah';
    angle = 'noah';
  }

  // Only a Christmas page preselects the Christmas gift; every other page starts neutral
  if (/christmas|bethlehem|nativity|advent/.test(`${slug} ${returnPath}`.toLowerCase())) occasionId = 'christmas';

  const story = getStoryConfig(storyId);
  return {
    storyId,
    occasionId,
    angle,
    story,
    verseRef: leadVerse?.reference || story.memoryVerseRef,
  };
}
