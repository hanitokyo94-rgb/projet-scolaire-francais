// draw-library.ts — the DROX Draw sketchbook.
//
// Every subject is hand-authored LINE ART in a 100×100 coordinate space
// (y grows downward), stored as an ordered list of SVG path `d` strings.
// DrawScreen animates them stroke-by-stroke (pathLength normalized dash
// reveal) while a hand-holding-a-pen cursor rides each path — so the user
// watches the agent draw, live.
//
// matchSubject() maps a free-text request (Arabic or English, with or
// without the "ارسم / draw" command word) onto one of the subjects. Unknown
// requests deterministically fall back to a "surprise" sketch so that
// whatever the user asks for, something gets drawn.

export type DrawSubject = {
  id: string;
  /** Arabic display name (normalized spelling). */
  ar: string;
  /** English display name. */
  en: string;
  /** Match tokens (already normalized Arabic forms). */
  keywords: string[];
  /** Ordered strokes; each a single-subpath SVG path in 100×100 space. */
  strokes: string[];
};

/** Circle path helper (two arcs). */
const C = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 -${r * 2} 0`;

export const DRAW_SUBJECTS: DrawSubject[] = [
  {
    id: "cat",
    ar: "قطة",
    en: "cat",
    keywords: ["قطة", "قطه", "قط", "قطط", "قطو", "كتي", "cat", "cats", "kitty", "kitten", "kittens"],
    strokes: [
      "M30 40a20 20 0 1 0 40 0a20 20 0 1 0-40 0",
      "M33 26 27 12l13 8",
      "M67 26 73 12l-13 8",
      "M40.5 36a2.4 3 0 1 0 4.8 0a2.4 3 0 1 0-4.8 0",
      "M54.7 36a2.4 3 0 1 0 4.8 0a2.4 3 0 1 0-4.8 0",
      "M47.6 45.5h4.8L50 48.6Z",
      "M50 48.6c-.4 2.6-3.4 3.4-5.6 1.8",
      "M50 48.6c.4 2.6 3.4 3.4 5.6 1.8",
      "M31 45l-11-2.4",
      "M31 49l-11 2.6",
      "M69 45l11-2.4",
      "M69 49l11 2.6",
      "M36 57c-6.5 7.5-9 17.5-7 26.5h42c2-9-.5-19-7-26.5",
      "M71 79c8 1.5 12.5-4 10.5-10.5",
    ],
  },
  {
    id: "dog",
    ar: "كلب",
    en: "dog",
    keywords: ["كلب", "كلاب", "جرو", "dog", "dogs", "puppy", "puppies", "doggy"],
    strokes: [
      "M32 41a18 17 0 1 0 36 0a18 17 0 1 0-36 0",
      "M33.5 29c-7.5-2.5-12.5 3-11 11 1.2 6 5.5 8.5 9 6.8",
      "M66.5 29c7.5-2.5 12.5 3 11 11-1.2 6-5.5 8.5-9 6.8",
      "M42 36.5a2 2.6 0 1 0 4 0a2 2.6 0 1 0-4 0",
      "M54 36.5a2 2.6 0 1 0 4 0a2 2.6 0 1 0-4 0",
      "M47.2 44.5a2.8 2.2 0 1 0 5.6 0a2.8 2.2 0 1 0-5.6 0",
      "M50 47v3.4c-.5 2.8-4 3.6-6.2 1.6",
      "M50 50.4c.5 2.8 4 3.6 6.2 1.6",
      "M37.5 55.5c-7 6-10 15-9 24.5h43c1-9.5-2-18.5-9-24.5",
      "M70 76c9-1 12.5-8 8.5-13.5",
    ],
  },
  {
    id: "house",
    ar: "بيت",
    en: "house",
    keywords: ["بيت", "منزل", "مسكن", "كوخ", "دار", "house", "home", "cabin", "hut"],
    strokes: [
      "M26 50v34h48V50",
      "M21 52 50 27l29 25",
      "M44 84V64h12v20",
      "M31 57h13v13H31Z",
      "M37.5 57v13",
      "M31 63.5h13",
      "M62 36.5V27h8v15",
    ],
  },
  {
    id: "tree",
    ar: "شجرة",
    en: "tree",
    keywords: ["شجرة", "شجره", "شجر", "اعشاب", "tree", "trees", "oak"],
    strokes: [
      "M50 13c-10.5 0-18 6.5-18 15 0 2.2.5 4.2 1.4 6-5.6 1.8-9.4 6.4-9.4 12 0 7.5 7 13 16.5 13h19c9.5 0 16.5-5.5 16.5-13 0-5.6-3.8-10.2-9.4-12 .9-1.8 1.4-3.8 1.4-6 0-8.5-7.5-15-18-15Z",
      "M47 59v29",
      "M53 59v29",
      "M37 88h26",
    ],
  },
  {
    id: "flower",
    ar: "زهرة",
    en: "flower",
    keywords: ["زهرة", "زهره", "ورد", "ورده", "الورد", "زهور", "flower", "flowers", "rose", "daisy"],
    strokes: [
      C(50, 36, 6.5),
      "M50 29.5c-5-4.5-5-13 0-15 5 2 5 10.5 0 15",
      "M56.5 36c4.5-5 13-5 15 0-2 5-10.5 5-15 0",
      "M50 42.5c5 4.5 5 13 0 15-5-2-5-10.5 0-15",
      "M43.5 36c-4.5 5-13 5-15 0 2-5 10.5-5 15 0",
      "M45.4 31.4c-1.5-6.5-8-10.5-12-8.5-1.5 4.5 3.5 10 12 8.5",
      "M54.6 31.4c1.5-6.5 8-10.5 12-8.5 1.5 4.5-3.5 10-12 8.5",
      "M54.6 40.6c1.5 6.5 8 10.5 12 8.5 1.5-4.5-3.5-10-12-8.5",
      "M45.4 40.6c-1.5 6.5-8 10.5-12 8.5-1.5-4.5 3.5-10 12-8.5",
      "M50 57.5c-1 10-1 19 .5 30.5",
      "M49.5 74c-9-1.5-14-8-14-15 7.5.5 13.5 6 14 15Z",
    ],
  },
  {
    id: "sun",
    ar: "شمس",
    en: "sun",
    keywords: ["شمس", "الشمس", "مشمس", "sun", "sunny"],
    strokes: [
      C(50, 50, 15),
      "M50 29v-9M50 80v-9M71 50h9M29 50h-9M64.5 35.5 71 29M35.5 64.5 29 71M64.5 64.5 71 71M35.5 35.5 29 29",
    ],
  },
  {
    id: "moon",
    ar: "قمر",
    en: "moon",
    keywords: ["قمر", "هلال", "بدر", "ليلة", "ليله", "moon", "crescent"],
    strokes: [
      "M61 15a37 37 0 1 0 0 70A29.5 29.5 0 0 1 61 15Z",
      "M26 25.5l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6Z",
      "M22 52l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1Z",
      C(30, 72, 1.8),
    ],
  },
  {
    id: "star",
    ar: "نجمة",
    en: "star",
    keywords: ["نجمة", "نجمه", "نجم", "نجوم", "star", "stars"],
    strokes: [
      "M50 14l11 22.4 24.5 3.6-17.8 17.3 4.2 24.5L50 70.4 28.1 81.8l4.2-24.5L14.5 39.9 39 36.3Z",
    ],
  },
  {
    id: "heart",
    ar: "قلب",
    en: "heart",
    keywords: ["قلب", "قلوب", "حب", "المحبة", "محبه", "heart", "hearts", "love"],
    strokes: [
      "M50 83.5C21.5 62.5 15 45.5 22.5 33.5c7-11 20.5-10 27.5 1.5 7-11.5 20.5-12.5 27.5-1.5 7.5 12 1 29-27.5 50Z",
    ],
  },
  {
    id: "car",
    ar: "سيارة",
    en: "car",
    keywords: ["سيارة", "سياره", "عربية", "عربيه", "مركبة", "مركبه", "car", "cars", "auto"],
    strokes: [
      "M15 66.5h70V57l-11.5-3-10.5-14H33l-8.5 14L15 57Z",
      C(31, 68.5, 7),
      C(69, 68.5, 7),
      "M37 43.5 31.5 53H43V43.5Z",
      "M63.5 43.5 69 53H57.5V43.5Z",
    ],
  },
  {
    id: "fish",
    ar: "سمكة",
    en: "fish",
    keywords: ["سمكة", "سمكه", "سمك", "حوت", "fish", "goldfish"],
    strokes: [
      "M20 50c10-13.5 29-19.5 45-12.5 8 3.5 12.5 8 12.5 12.5S73 59 65 62.5C49 69.5 30 63.5 20 50Z",
      "M77.5 50 89 40.5 87 50l2 9.5Z",
      C(33.5, 46.5, 2.2),
      "M42 39c-3.2 7-3.2 15 0 22",
      C(27, 29.5, 2.5),
      C(21.5, 22.5, 1.7),
    ],
  },
  {
    id: "bird",
    ar: "طائر",
    en: "bird",
    keywords: ["طائر", "طير", "عصفور", "عصافير", "كناري", "bird", "birds", "sparrow", "parrot"],
    strokes: [
      "M18 79h56",
      "M68 79c6.5-2 9-7.5 8-12-4.5 1-8 6.5-8 12Z",
      "M39 79c-6-9-3.5-21.5 5.5-26 9-4.5 19.5-.5 22.5 7 2.5 6.5 0 14-5.5 19Z",
      "M64 64.5 77 58.5l-4.5 13",
      C(38, 52, 9),
      "M29.5 51.5 22 53.5l7.5 3",
      C(36, 50, 1.6),
    ],
  },
  {
    id: "rocket",
    ar: "صاروخ",
    en: "rocket",
    keywords: ["صاروخ", "صواريخ", "space", "spaceship", "rocket"],
    strokes: [
      "M50 11c10 8.5 15.5 20.5 15.5 33 0 8-2 15-5.5 20.5H40C36.5 59 34.5 52 34.5 44 34.5 31.5 40 19.5 50 11Z",
      C(50, 37, 5.5),
      "M40 59c-8.5 4-13 12.5-13 23 6.5-4.5 12.5-6.5 18-6.5",
      "M60 59c8.5 4 13 12.5 13 23-6.5-4.5-12.5-6.5-18-6.5",
      "M42 64.5h16",
      "M45.5 70c.5 6 2 10.5 4.5 14 2.5-3.5 4-8 4.5-14",
    ],
  },
  {
    id: "robot",
    ar: "روبوت",
    en: "robot",
    keywords: ["روبوت", "ربوت", "انسان الي", "robot", "bots", "android"],
    strokes: [
      "M33 39.5h34a4.5 4.5 0 0 1 4.5 4.5v13a4.5 4.5 0 0 1-4.5 4.5H33a4.5 4.5 0 0 1-4.5-4.5V44a4.5 4.5 0 0 1 4.5-4.5Z",
      "M50 39.5V31",
      C(50, 27.5, 2.6),
      C(42.5, 49.5, 3.6),
      C(57.5, 49.5, 3.6),
      "M42.5 57.5h15",
      "M38 61.5v14.5a4.5 4.5 0 0 0 4.5 4.5h15a4.5 4.5 0 0 0 4.5-4.5V61.5",
      "M44 69.5h12",
      "M30.5 64.5c-5.5 2.5-8.5 7-8.5 13.5",
      "M69.5 64.5c5.5 2.5 8.5 7 8.5 13.5",
      "M44.5 80.5V88",
      "M55.5 80.5V88",
    ],
  },
  {
    id: "butterfly",
    ar: "فراشة",
    en: "butterfly",
    keywords: ["فراشة", "فراشه", "فراديس", "butterfly", "butterflies"],
    strokes: [
      "M50 31v42",
      C(50, 26.5, 3.2),
      "M48.2 24.3c-3-4.5-6.5-6.8-10-7",
      "M51.8 24.3c3-4.5 6.5-6.8 10-7",
      "M48.5 41C39 27.5 22.5 27 20.5 39c-1.8 10.5 10.5 15 21.5 14",
      "M42 53c-10.5-1.5-19 4.5-15.5 12.5 3.5 7.5 16.5 4.5 22-9",
      "M51.5 41C61 27.5 77.5 27 79.5 39c1.8 10.5-10.5 15-21.5 14",
      "M58 53c10.5-1.5 19 4.5 15.5 12.5-3.5 7.5-16.5 4.5-22-9",
    ],
  },
  {
    id: "cloud",
    ar: "سحابة",
    en: "cloud",
    keywords: ["سحابة", "سحابه", "غيم", "مطر", "شتاء", "cloud", "clouds", "rain", "storm"],
    strokes: [
      "M29 66.5c-7.5 0-13-5.5-13-12s5.5-12 12.5-12C30 34 37 28 45.5 28c7.5 0 13.5 4.5 15.5 11 1.5-.5 3-.8 4.5-.8 6.6 0 11.5 5.3 11.5 12s-5.5 16.3-12.5 16.3Z",
      "M36 75l-2.2 6.5",
      "M48.5 75l-2.2 6.5",
      "M61 75l-2.2 6.5",
    ],
  },
  {
    id: "umbrella",
    ar: "مظلة",
    en: "umbrella",
    keywords: ["مظلة", "مظله", "شمسية", "شمسيه", "umbrella"],
    strokes: [
      "M17.5 52C17.5 33 32 19.5 50 19.5S82.5 33 82.5 52Z",
      "M17.5 52c4.2-4.2 10.3-4.2 14.5 0 4.2-4.2 10.3-4.2 14.5 0 4.2-4.2 10.3-4.2 14.5 0 4.2-4.2 10.3-4.2 14.5 0",
      "M50 19.5v-5.5",
      "M50 52v25.5c0 4-3 7.5-7.5 7.5-3.5 0-6.5-2.5-7.3-5.8",
    ],
  },
  {
    id: "icecream",
    ar: "آيس كريم",
    en: "ice cream",
    keywords: ["ايس كريم", "ايسكريم", "ايس", "مثلجات", "بوظة", "بوظه", "gelato", "ice", "cream", "icecream"],
    strokes: [
      "M39.5 52.5 50 85l10.5-32.5",
      "M42.6 62.5 56.4 57.2",
      "M45 71.5 56.5 66.3",
      "M39.5 52.5c-6 0-9.5-4.8-8.5-9.2.9-4 4.8-6.3 8.5-5.5C39.7 31.5 44.3 27 50 27s10.3 4.5 10.5 10.8c3.7-.8 7.6 1.5 8.5 5.5 1 4.4-2.5 9.2-8.5 9.2Z",
      C(50, 23, 2.6),
      "M50 20.4c-.3-2.8 1.2-5 3.8-6",
    ],
  },
  {
    id: "pizza",
    ar: "بيتزا",
    en: "pizza",
    keywords: ["بيتزا", "بيتزا", "pizza", "slice"],
    strokes: [
      "M50 88 19.5 34c18.5-10.5 42.5-10.5 61 0Z",
      "M24.5 40.5c15.5-8.5 35.5-8.5 51 0",
      C(42, 45, 3.6),
      C(58, 45, 3.6),
      C(50, 60, 3.6),
    ],
  },
  {
    id: "boat",
    ar: "قارب",
    en: "boat",
    keywords: ["قارب", "مركب", "سفينة", "سفينه", "شراعي", "boat", "ship", "sail", "sailboat"],
    strokes: [
      "M21 62.5h58l-8.5 14.5h-41Z",
      "M50 62.5V21",
      "M53.5 25c12.5 5.5 20 15.5 22 26.5h-22Z",
      "M46.5 31c-9.5 4.5-15.5 12-17.5 20.5h17.5Z",
      "M13 84c4.5-4.5 9.5-4.5 14 0s9.5 4.5 14 0 9.5-4.5 14 0 9.5 4.5 14 0 9.5-4.5 14 0",
    ],
  },
  {
    id: "balloon",
    ar: "بالون",
    en: "balloon",
    keywords: ["بالون", "بالونات", "فقاعة", "فقاعه", "balloon", "balloons"],
    strokes: [
      "M50 13.5c-12.5 0-21 9.5-21 21 0 12 10 20.5 16.5 24.5h9C61 55 71 46.5 71 34.5c0-11.5-8.5-21-21-21Z",
      "M46.5 59 50 64.5l3.5-5.5",
      "M50 64.5c-5 7 5 11 0 17.5-3 4-.5 7 .5 8",
      "M41.5 26c-3 2.2-4.5 5.2-4.5 8.8",
    ],
  },
  {
    id: "gift",
    ar: "هدية",
    en: "gift",
    keywords: ["هدية", "هديه", "هد", "عيدية", "عيديه", "gift", "present", "surprise"],
    strokes: [
      "M26.5 50h47v32h-47Z",
      "M22.5 39.5h55V50h-55Z",
      "M50 39.5V82",
      "M50 39.5c-8.5 0-14-4-14-9.5 0-4 3-7 7-7 5.5 0 7 8.5 7 16.5",
      "M50 39.5c8.5 0 14-4 14-9.5 0-4-3-7-7-7-5.5 0-7 8.5-7 16.5",
    ],
  },
  {
    id: "crown",
    ar: "تاج",
    en: "crown",
    keywords: ["تاج", "ملك", "ملكه", "crown", "king", "queen"],
    strokes: [
      "M20 73.5 15.5 36l19 12.5L50 25l15.5 23.5 19-12.5L80 73.5Z",
      C(50, 60, 2.6),
      C(32, 62, 2.2),
      C(68, 62, 2.2),
    ],
  },
  {
    id: "smile",
    ar: "وجه مبتسم",
    en: "smiley",
    keywords: ["ابتسامة", "ابتسامه", "وجه", "ضحكة", "ضحكه", "smile", "face", "happy", "smiley"],
    strokes: [
      C(50, 50, 27),
      C(40.5, 42.5, 2.4),
      C(59.5, 42.5, 2.4),
      "M37.5 57c4.5 7 20.5 7 25 0",
    ],
  },
  {
    id: "coffee",
    ar: "فنجان قهوة",
    en: "coffee",
    keywords: ["قهوة", "قهوه", "كوب", "شاي", "شاهي", "كافيين", "coffee", "cup", "tea", "mug"],
    strokes: [
      "M29.5 41.5h35V60c0 8.5-7.5 15-16.5 15h-2c-9 0-16.5-6.5-16.5-15Z",
      "M64.5 45.5h3.5a6.5 6.5 0 0 1 0 13h-3.5",
      "M40.5 33c0-4 3-4.5 3-8.5",
      "M50.5 33c0-4 3-4.5 3-8.5",
      "M25.5 80.5h49",
    ],
  },
  {
    id: "eye",
    ar: "عين",
    en: "eye",
    keywords: ["عين", "عيون", "ناظر", "eye", "eyes"],
    strokes: [
      "M13.5 50C23.5 36 36.5 29 50 29s26.5 7 36.5 21C76.5 64 63.5 71 50 71s-26.5-7-36.5-21Z",
      C(50, 50, 10.5),
      C(50, 50, 3.4),
      "M50 29v-5",
      "M30 33.5l-3-4",
      "M70 33.5l3-4",
    ],
  },
  {
    id: "music",
    ar: "نوتة موسيقية",
    en: "music note",
    keywords: ["نوتة", "نوت", "موسيقى", "موسيقي", "اغنية", "اغنيه", "غناء", "music", "song", "note", "sing"],
    strokes: [
      "M39.5 71.5V30",
      "M67.5 63.5V24.5",
      "M39.5 30l28-5.5",
      "M25.5 71.5a7 5 0 1 0 14 0a7 5 0 1 0-14 0",
      "M53.5 63.5a7 5 0 1 0 14 0a7 5 0 1 0-14 0",
    ],
  },
  {
    id: "ghost",
    ar: "شبح",
    en: "ghost",
    keywords: ["شبح", "اشباح", "روح", "جني", "جن", "ghost", "boo"],
    strokes: [
      "M28 85V46.5C28 33.5 37.7 24 50 24s22 9.5 22 22.5V85l-7.3-6-7.4 6-7.3-6-7.3 6-7.4-6Z",
      C(43, 46.5, 2.8),
      C(57, 46.5, 2.8),
      C(50, 57, 3.4),
    ],
  },
  {
    id: "cactus",
    ar: "صبار",
    en: "cactus",
    keywords: ["صبار", "cactus"],
    strokes: [
      "M42 82V38.5c0-5 3.6-9 8-9s8 4 8 9V82",
      "M42 55.5h-7.5c-4 0-7.5-3.2-7.5-7.2V39",
      "M58 49.5h7.5c4 0 7.5-3.2 7.5-7.2V36",
      "M34.5 82h31l-3.5 9.5h-24Z",
      "M32.5 73.5h35V82h-35Z",
      "M47 48h.01M53.5 56h.01M47.5 63h.01",
    ],
  },
  {
    id: "diamond",
    ar: "ماسة",
    en: "diamond",
    keywords: ["ماسة", "الماس", "الماست", "دايمند", "diamond", "gem", "jewel"],
    strokes: [
      "M28.5 30h43L85 46.5 50 86.5 15 46.5Z",
      "M15 46.5h70",
      "M28.5 30l13.5 16.5L50 30l8 16.5L71.5 30",
      "M42 46.5 50 86.5 58 46.5",
    ],
  },
];

/* ── Request → subject matching ─────────────────────────────────────────── */

/** Normalize Arabic text: strip diacritics/tatweel, unify alef/ya/ta-marbuta. */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase();
}

/** Command / filler words dropped before keyword matching. */
const STOP = new Set([
  "ارسم", "ارسمي", "لرسم", "رسم", "رسمه", "رسمة", "سوي", "سويه", "اعمل", "اعملي",
  "امر", "لي", "ليا", "من", "فضلك", "رجاء", "صورة", "صوره", "شكل", "ممكن",
  "draw", "drawing", "sketch", "please", "can", "you", "me", "a", "an", "the",
  "of", "my", "nice", "cute", "little", "big", "plz", "pls",
]);

/** Strip the definite article (and its common prefixes) from an Arabic token. */
function stripArticle(tok: string): string {
  return tok.replace(/^(وال|فال|كال|بال|لل|ال)/, "");
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const FALLBACKS = ["star", "heart", "rocket", "butterfly", "smile", "balloon"];

export type SubjectMatch =
  | { matched: true; subject: DrawSubject }
  | { matched: false; subject: DrawSubject };

/**
 * Match a free-text request ("ارسم قطة", "draw a rocket", "قلب") to a
 * subject. When nothing matches, a deterministic surprise subject is
 * returned (matched:false) so the agent still draws something.
 */
export function matchSubject(raw: string): SubjectMatch {
  const norm = normalizeArabic(raw.trim());
  const tokens = norm.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const content = tokens.filter((t) => !STOP.has(t) && !STOP.has(stripArticle(t)));
  const candidates = new Set<string>();
  for (const t of [...tokens, ...content]) {
    candidates.add(t);
    candidates.add(stripArticle(t));
  }

  let best: DrawSubject | null = null;
  let bestLen = 0;
  for (const subject of DRAW_SUBJECTS) {
    for (const kw of subject.keywords) {
      const k = normalizeArabic(kw);
      if (candidates.has(k) && k.length > bestLen) {
        best = subject;
        bestLen = k.length;
      }
    }
  }
  if (best) return { matched: true, subject: best };

  const pick = FALLBACKS[hashString(norm) % FALLBACKS.length];
  const fb = DRAW_SUBJECTS.find((s) => s.id === pick)!;
  return { matched: false, subject: fb };
}
