import type { CrosswordRound, PlayerAvatar, ThemeCategory } from '../types/game';

export const HOST_MASCOT_IMAGE = '/src/assets/images/host_ngakak_mascot_1798295741266.jpg';

export const PLAYER_AVATARS: PlayerAvatar[] = [
  { id: 'cat', emoji: '🐱', label: 'Kucing Oren', bg: '#FFE5B4' },
  { id: 'frog', emoji: '🐸', label: 'Kodok Santuy', bg: '#D8F8E1' },
  { id: 'duck', emoji: '🦆', label: 'Bebek Kwek', bg: '#FFF3B0' },
  { id: 'fox', emoji: '🦊', label: 'Rubah Licik', bg: '#FFD6BA' },
  { id: 'panda', emoji: '🐼', label: 'Panda Rebahan', bg: '#E2ECE9' },
  { id: 'octopus', emoji: '🐙', label: 'Gurita Multitask', bg: '#F3D8FF' },
  { id: 'dino', emoji: '🦖', label: 'Dino Receh', bg: '#CCFBF1' },
  { id: 'monkey', emoji: '🐵', label: 'Monyet Kepo', bg: '#FDE68A' },
];

export const LIVE_REACTIONS = [
  { emoji: '😂', label: 'Ngakak' },
  { emoji: '🤯', label: 'Mekel' },
  { emoji: '🤡', label: 'Badut' },
  { emoji: '🔥', label: 'Pecah' },
  { emoji: '👏', label: 'Keren' },
  { emoji: '🍅', label: 'Lempar Tomat' },
] as const;

export const THEME_OPTIONS: Array<{ id: ThemeCategory; label: string; desc: string }> = [
  { id: 'random', label: 'Campur Random', desc: 'Semua tema kocak dicampur rata' },
  { id: 'kuliner', label: 'Kuliner & Jajanan', desc: 'Bakso, bubur, sate, sampai gorengan' },
  { id: 'benda_rumah', label: 'Benda & Rumah', desc: 'Guling, bantal, pintu, sampai gelas kos' },
  { id: 'tongkrongan', label: 'Keseharian & Tongkrongan', desc: 'Ngopi, telat, hewan absurd, & cuaca' },
];

export const STATIC_ROUNDS: CrosswordRound[] = [
  {
    roundNumber: 1,
    theme: 'Kuliner & Drama Pagi',
    category: 'kuliner',
    gridSize: 7,
    starredClueNumber: '1-mendatar',
    words: [
      {
        id: '1-mendatar',
        number: 1,
        direction: 'across',
        row: 1,
        col: 1,
        answer: 'BAKSO',
        hint: 'Bulat, kenyal, sejuta umat. Dipanggil lewat bunyi mangkuk dipukul di depan rumah.',
        visualPrompt:
          'A bowl of steaming soup where cheerful round meatballs wear cool sunglasses and a tiny bow tie posing proudly like a big boss, holding a tiny fork.',
        emojiFallback: ['🍜', '😎', '⚾'],
        funnyAngleHint: 'Kenapa bola dagingnya pakai kacamata hitam kayak bos besar?',
        imageUrl: '/src/assets/images/clue_bakso_boss_1798295741847.jpg',
        cardBg: '#FFF3CD',
        cardAccent: '#FFB703',
      },
      {
        id: '1-menurun',
        number: 1,
        direction: 'down',
        row: 1,
        col: 1,
        answer: 'BUBUR',
        hint: 'Pemicu debat nasional setiap jam 7 pagi: tim aduk vs tim nggak diaduk.',
        visualPrompt:
          'A bowl of creamy rice porridge dramatically split down the middle like a debate arena: left side wildly stirring with a spoon, right side sitting calmly with neat toppings.',
        emojiFallback: ['🥣', '⚔️', '🥄'],
        funnyAngleHint: 'Kubunya sedang perang saudara gara-gara satu sendok!',
        imageUrl: '/src/assets/images/clue_bubur_debate_1798295741790.jpg',
        cardBg: '#DFF6FF',
        cardAccent: '#00B4D8',
      },
      {
        id: '2-menurun',
        number: 2,
        direction: 'down',
        row: 1,
        col: 4,
        answer: 'SAUS',
        hint: 'Teman setia gorengan dan mi instan; kadang pedas, kadang cuma warna merah doang.',
        visualPrompt:
          'A happy red squeeze bottle wearing a tiny superhero cape jumping toward crispy snacks while squirting a playful red ribbon swirl.',
        emojiFallback: ['🌶️', '🦸', '🍟'],
        funnyAngleHint: 'Si merah sok jadi pahlawan di atas piring gorengan.',
        imageUrl: '/src/assets/images/clue_saus_hero_1798295741918.jpg',
        cardBg: '#E3FCEF',
        cardAccent: '#2EC4B6',
      },
      {
        id: '3-mendatar',
        number: 3,
        direction: 'across',
        row: 3,
        col: 1,
        answer: 'BOLU',
        hint: 'Kue spons empuk andalan arisan, hajatan, dan oleh-oleh keluarga.',
        visualPrompt:
          'A fluffy yellow round sponge cake character smiling blissfully while bouncing gently on a soft pillow like a cloud with festive sprinkles around.',
        emojiFallback: ['🍰', '☁️', '🎉'],
        funnyAngleHint: 'Saking lembutnya sampai berani tidur siang di atas bantal.',
        imageUrl: '/src/assets/images/clue_bolu_cloud_1798295741974.jpg',
        cardBg: '#F0E6FF',
        cardAccent: '#9B5DE5',
      },
    ],
  },
  {
    roundNumber: 2,
    theme: 'Benda Kos & Kamar Tidur',
    category: 'benda_rumah',
    gridSize: 7,
    starredClueNumber: '1-mendatar',
    words: [
      {
        id: '1-mendatar',
        number: 1,
        direction: 'across',
        row: 1,
        col: 0,
        answer: 'GULING',
        hint: 'Sahabat peluk paling setia warga Indonesia sejak lahir; tanpa dia tidur terasa hampa.',
        visualPrompt:
          'A cozy smiling long bolster pillow wearing a pastel sleep mask giving a dramatic bear hug to a sleepy blanket on a bed.',
        emojiFallback: ['🛏️', '🤗', '😴'],
        funnyAngleHint: 'Benda apa yang bikin jomblo nggak pernah merasa kesepian jam 2 pagi?',
        imageUrl: '/src/assets/images/clue_guling_bestie_1798295744064.jpg',
        cardBg: '#FFE8D6',
        cardAccent: '#FF7B54',
      },
      {
        id: '2-menurun',
        number: 2,
        direction: 'down',
        row: 0,
        col: 3,
        answer: 'PINTU',
        hint: 'Benda yang paling sering dibanting pas lagi ngambek, tapi tetap setia jaga kamar.',
        visualPrompt:
          'A cheerful wooden bedroom door with expressive eyes holding a tiny welcome mat while flexing its brass doorknob like a friendly bouncer.',
        emojiFallback: ['🚪', '🔑', '🕺'],
        funnyAngleHint: 'Kerjanya cuma buka-tutup, tapi kalau lupa dikunci bikin deg-degan!',
        cardBg: '#DFF6FF',
        cardAccent: '#00B4D8',
      },
      {
        id: '3-menurun',
        number: 3,
        direction: 'down',
        row: 1,
        col: 5,
        answer: 'GELAS',
        hint: 'Sering nongkrong berhari-hari di meja belajar penuh bekas kopi sampai lupa dicuci.',
        visualPrompt:
          'A cute clear drinking glass wearing tiny spectacles nervously sweating ice cubes next to a stack of textbooks on a desk.',
        emojiFallback: ['🥛', '🧊', '🫧'],
        funnyAngleHint: 'Kenapa wadah bening ini hobi banget ngumpul di sebelah laptop?',
        cardBg: '#E3FCEF',
        cardAccent: '#2EC4B6',
      },
      {
        id: '4-mendatar',
        number: 4,
        direction: 'across',
        row: 3,
        col: 0,
        answer: 'BANTAL',
        hint: 'Empuk di kepala, makin nyaman justru pas sarungnya udah agak buluk.',
        visualPrompt:
          'A plump fluffy white pillow character wearing a golden crown snoring peacefully on a floating cloud while alarm clocks try to wake it.',
        emojiFallback: ['☁️', '👑', '⏰'],
        funnyAngleHint: 'Musuh terbesar alarm jam 6 pagi nih!',
        cardBg: '#F0E6FF',
        cardAccent: '#9B5DE5',
      },
    ],
  },
  {
    roundNumber: 3,
    theme: 'Hewan & Tingkah Absurd',
    category: 'tongkrongan',
    gridSize: 7,
    starredClueNumber: '1-mendatar',
    words: [
      {
        id: '1-mendatar',
        number: 1,
        direction: 'across',
        row: 1,
        col: 0,
        answer: 'KUCING',
        hint: 'Majikan sejati di rumah; yang warna oren biasanya paling preman se-komplek.',
        visualPrompt:
          'A chubby orange tabby cat wearing a tiny royal cape sitting smugly on a laptop keyboard refusing to move.',
        emojiFallback: ['🐱', '👑', '💻'],
        funnyAngleHint: 'Kenapa majikan berbulu ini selalu duduk tepat di atas keyboard?',
        cardBg: '#FFF3CD',
        cardAccent: '#FFB703',
      },
      {
        id: '1-menurun',
        number: 1,
        direction: 'down',
        row: 1,
        col: 0,
        answer: 'KODOK',
        hint: 'Penyanyi konser gratis di halaman setiap kali hujan turun deras malam-malam.',
        visualPrompt:
          'A plump green frog wearing a tiny bow tie singing passionately into a leaf microphone under rain droplets.',
        emojiFallback: ['🐸', '🎤', '🌧️'],
        funnyAngleHint: 'Vokalis band indie yang cuma manggung pas gerimis!',
        cardBg: '#E3FCEF',
        cardAccent: '#2EC4B6',
      },
      {
        id: '2-menurun',
        number: 2,
        direction: 'down',
        row: 1,
        col: 2,
        answer: 'CICAK',
        hint: 'Atlet panjat dinding profesional yang hobinya bikin kaget pas tiba-tiba jatuh ke bahu.',
        visualPrompt:
          'A silly little wall lizard wearing ninja headband sneaking across a ceiling toward a surprised mosquito.',
        emojiFallback: ['🦎', '🥷', '🦟'],
        funnyAngleHint: 'Ninja dinding yang lagunya semua orang hafal sejak TK!',
        cardBg: '#DFF6FF',
        cardAccent: '#00B4D8',
      },
      {
        id: '3-mendatar',
        number: 3,
        direction: 'across',
        row: 4,
        col: 2,
        answer: 'AYAM',
        hint: 'Alarm alami kampung yang nyala jam 4 pagi tanpa tombol snooze, juga favorit geprek.',
        visualPrompt:
          'A proud rooster wearing sunglasses holding a megaphone next to a sleepy rising sun.',
        emojiFallback: ['🐔', '📢', '🌅'],
        funnyAngleHint: 'Pagi jadi alarm, siang jadi lauk geprek level 5!',
        cardBg: '#FFE0EC',
        cardAccent: '#FF5D8F',
      },
    ],
  },
  {
    roundNumber: 4,
    theme: 'Tongkrongan & Drama Kerja',
    category: 'tongkrongan',
    gridSize: 7,
    starredClueNumber: '1-mendatar',
    words: [
      {
        id: '1-mendatar',
        number: 1,
        direction: 'across',
        row: 1,
        col: 1,
        answer: 'NGOPI',
        hint: 'Alasan resmi ngajak ketemuan padahal 90% isinya cuma gosip dan curhat.',
        visualPrompt:
          'Two smiling iced coffee cups clinking together wearing cool sneakers while gossiping with comic musical notes.',
        emojiFallback: ['☕', '🗣️', '✨'],
        funnyAngleHint: 'Bilangnya bentar doang, tahu-tahu kafe udah mau tutup!',
        cardBg: '#FFF3CD',
        cardAccent: '#FFB703',
      },
      {
        id: '1-menurun',
        number: 1,
        direction: 'down',
        row: 1,
        col: 1,
        answer: 'NONTON',
        hint: 'Niatnya cuma 1 episode sebelum tidur, tahu-tahu udah subuh dan mata panda.',
        visualPrompt:
          'A funny character buried in popcorn buckets staring wide-eyed at a glowing TV remote at 3 AM.',
        emojiFallback: ['🍿', '📺', '👀'],
        funnyAngleHint: 'Katanya "satu episode lagi", eh tau-tau matahari terbit!',
        cardBg: '#F0E6FF',
        cardAccent: '#9B5DE5',
      },
      {
        id: '2-menurun',
        number: 2,
        direction: 'down',
        row: 1,
        col: 4,
        answer: 'PULANG',
        hint: 'Kalimat paling ditunggu pukul 17.00 tepat pas laptop langsung ditutup secepat kilat.',
        visualPrompt:
          'A happy backpack character sprinting joyfully out of an office door with speed lines and confetti.',
        emojiFallback: ['🏃', '🎒', '🏠'],
        funnyAngleHint: 'Baru jam 16.59 tas udah siap di pundak!',
        cardBg: '#E3FCEF',
        cardAccent: '#2EC4B6',
      },
      {
        id: '3-mendatar',
        number: 3,
        direction: 'across',
        row: 4,
        col: 1,
        answer: 'TELAT',
        hint: 'Status klasik yang selalu diikuti kalimat legendaris: "OTW kok, bentar lagi sampai!"',
        visualPrompt:
          'A panicked alarm clock character running with toast in its mouth while a scooter zooms past.',
        emojiFallback: ['⏰', '🛵', '😅'],
        funnyAngleHint: 'Bilangnya udah di jalan, padahal baru selesai mandi!',
        cardBg: '#FFE0EC',
        cardAccent: '#FF5D8F',
      },
    ],
  },
  {
    roundNumber: 5,
    theme: 'Jajanan & Drama Cuaca',
    category: 'kuliner',
    gridSize: 7,
    starredClueNumber: '1-mendatar',
    words: [
      {
        id: '1-mendatar',
        number: 1,
        direction: 'across',
        row: 1,
        col: 0,
        answer: 'PAYUNG',
        hint: 'Selalu dibawa pas cuaca panas terik, eh pas hujan badai malah ketinggalan di rumah.',
        visualPrompt:
          'A colorful smiling umbrella character dancing dramatically in rain boots while a tiny raincloud chases it.',
        emojiFallback: ['☂️', '🌦️', '💃'],
        funnyAngleHint: 'Sedia benda ini sebelum hujan, tapi sering lupa naruh di mana!',
        cardBg: '#DFF6FF',
        cardAccent: '#00B4D8',
      },
      {
        id: '1-menurun',
        number: 1,
        direction: 'down',
        row: 1,
        col: 0,
        answer: 'PISANG',
        hint: 'Buah kuning favorit yang nasibnya makin naik derajat kalau udah digoreng pake keju.',
        visualPrompt:
          'A cheeky yellow banana character wearing a chef hat diving happily into a crunchy crispy golden coat.',
        emojiFallback: ['🍌', '🧀', '😋'],
        funnyAngleHint: 'Enak dimakan langsung, makin sakti kalau jadi gorengan!',
        cardBg: '#FFF3CD',
        cardAccent: '#FFB703',
      },
      {
        id: '2-menurun',
        number: 2,
        direction: 'down',
        row: 0,
        col: 3,
        answer: 'HUJAN',
        hint: 'Cuaca syahdu pemicu lapar mendadak dan bikin jemuran tetangga langsung darurat.',
        visualPrompt:
          'A chubby cute cloud character playfully watering a surprised clothesline while a bowl of hot noodles steams nearby.',
        emojiFallback: ['🌧️', '☁️', '👕'],
        funnyAngleHint: 'Baru aja jemur baju, langsung turun rintik-rintik!',
        cardBg: '#F0E6FF',
        cardAccent: '#9B5DE5',
      },
      {
        id: '3-mendatar',
        number: 3,
        direction: 'across',
        row: 3,
        col: 2,
        answer: 'SATE',
        hint: 'Daging tusuk bumbu kacang yang asap kipasannya bisa bikin satu komplek langsung lapar.',
        visualPrompt:
          'Happy wooden skewers of grilled meat waving a tiny bamboo fan creating delicious smoky heart puffs.',
        emojiFallback: ['🍢', '🔥', '🥜'],
        funnyAngleHint: 'Belum kelihatan abangnya, bau asapnya udah nyampe kamar!',
        cardBg: '#FFE0EC',
        cardAccent: '#FF5D8F',
      },
    ],
  },
];

export interface BotPersona {
  id: string;
  name: string;
  avatar: PlayerAvatar;
  personality: string;
  accuracyRate: number;
  speedRangeSec: [number, number];
  plesetanByAnswer: Record<string, string[]>;
  genericPlesetan: string[];
}

export const BOT_PERSONAS: BotPersona[] = [
  {
    id: 'bot-budi',
    name: 'Budi Receh',
    avatar: PLAYER_AVATARS[0],
    personality: 'Tukang plesetan receh level bapak-bapak',
    accuracyRate: 0.8,
    speedRangeSec: [24, 48],
    plesetanByAnswer: {
      BAKSO: [
        'Bakso CEO abis meeting langsung nyemplung kuah',
        'Bola daging sok ngartis takut silau kamera',
      ],
      GULING: [
        'Pacar resmi kaum rebahan yang nggak pernah ngambek',
        'Bantal panjang pemegang rekor pelukan terbanyak',
      ],
      KUCING: [
        'Bos kantor yang gajinya dibayar pakai ikan asin',
        'Mandor keyboard paling keras kepala se-RT',
      ],
      NGOPI: [
        'Rapat penting berkedok ghibah 4 jam nonstop',
        'Bensin manusia biar mata nggak merem di Zoom',
      ],
      PAYUNG: [
        'Perisai anti basah yang selalu ilang pas hujan',
        'Atap portabel buat melarikan diri dari gerimis',
      ],
    },
    genericPlesetan: [
      'Ini mah jelas wujud asli gaji yang numpang lewat!',
      'Kelihatan banget ekspresinya habis begadang nonton bola',
      'Plot twist: sebenarnya dia lagi nyamar jadi benda kos!',
    ],
  },
  {
    id: 'bot-siti',
    name: 'Siti Kilat',
    avatar: PLAYER_AVATARS[2],
    personality: 'Anak cerdas tapi hobi nge-roast tipis',
    accuracyRate: 0.9,
    speedRangeSec: [18, 38],
    plesetanByAnswer: {
      BAKSO: [
        'Pentol sultan yang kacamata hitamnya lebih mahal dari mangkuknya',
        'Bakso beranak tapi ini versi bakso ber-karier',
      ],
      GULING: [
        'Teman curhat paling sabar walau tiap malam ditendang',
        'Guling spa mode on, siap lembur tidur siang',
      ],
      KUCING: [
        'Si oren lagi nge-review tugas skripsi pakai kaki',
        'Kucing HRD yang nolak semua pengajuan cuti',
      ],
      NGOPI: [
        'Es kopi susu gula aren penyelamat deadline jam 3 sore',
        'Ritual nongkrong biar kelihatan produktif di kafe',
      ],
      PAYUNG: [
        'Benda estetik yang suka dipinjem temen lalu menghilang',
        'Pelindung rambut badai biar nggak lepek kena hujan',
      ],
    },
    genericPlesetan: [
      'Sumpah ini vibe-nya kayak aku pas Senin pagi belum sarapan!',
      'Keren banget gayanya, cocok masuk cover majalah komplek',
      'Fix ini karakter utama di drama kehidupan sehari-hari!',
    ],
  },
  {
    id: 'bot-ucok',
    name: 'Ucok Santuy',
    avatar: PLAYER_AVATARS[1],
    personality: 'Santai banget, kadang tebakannya ngelantur lucu',
    accuracyRate: 0.65,
    speedRangeSec: [30, 55],
    plesetanByAnswer: {
      BAKSO: [
        'Bola bowling rasa sapi yang lagi liburan ke kolam kaldu',
        'Om bakso lagi pose buat foto KTP baru',
      ],
      GULING: [
        'Sosis raksasa isi kapuk anti bikin lapar',
        'Bestie kasur yang ikut begadang sampai subuh',
      ],
      KUCING: [
        'Harimau versi hemat yang takut sama suara plastik',
        'Kucing influencer lagi endorse kasur empuk',
      ],
      NGOPI: [
        'Minuman ajaib biar ngantuknya pindah ke jam 2 pagi',
        'Nongkrong santai modal es batu segelas sampai malam',
      ],
      PAYUNG: [
        'Jamur warna-warni yang cuma mekar pas mendung',
        'Parasut mini buat lari dari hujan dadakan',
      ],
    },
    genericPlesetan: [
      'Jujur agak bingung, tapi mukanya lucu banget jadi aku dukung!',
      'Kayaknya ini benda rahasia yang suka dicari ibu-ibu di dapur',
      '10 dari 10 buat gaya berposenya yang penuh percaya diri!',
    ],
  },
];

export const OFFLINE_HOST_OPENERS = [
  'Waduhhh, siap-siap pegang perut! Mari kita bedah jawaban paling pecah ronde ini!',
  'Gokil semua nih pesertanya! Ada yang jenius, ada juga yang otaknya lagi jalan-jalan!',
  'Bel bunyi! Waktunya Host Ngakak buka kartu dan nge-roast tipis-tipis!',
  'Aduh aduh, kreativitas kalian udah melewati batas wajar nih, mari kita cek!',
  'Siap-siap ketawa! Mari lihat siapa yang pinter TTS dan siapa yang bakat jadi komika!',
];

export const OFFLINE_HOST_CLOSERS = [
  'Mantap jiwa! Tarik napas dulu, ronde selanjutnya bakal makin absurd!',
  'Kocak parah! Siapin jari dan imajinasi buat ronde berikutnya ya!',
  'Gas pol terus! Papan skor mulai panas nih, hati-hati disalip!',
  'Juara semua humornya! Yuk langsung meluncur ke tantangan berikutnya!',
];

export const OFFLINE_ROAST_COMMENTS = [
  'Receh banget tapi kok masuk akal ya, bikin ketawa tipis!',
  'Imajinasi tingkat dewa! Gambarnya langsung setuju sama kamu!',
  'Waduh ini jawaban atau stand-up comedy? Kena banget punchline-nya!',
  'Agak melenceng dikit sih, tapi niat melucunya patut dapat tepuk tangan!',
  'Gokil! Cocok banget sama ekspresi gambarnya, definisi plesetan juara!',
  'Sumpah ngakak, bisa-bisanya kepikiran jawaban se-random ini!',
];

export function selectRoundsForTheme(theme: ThemeCategory, total = 5): CrosswordRound[] {
  if (theme === 'random') {
    return STATIC_ROUNDS.slice(0, total).map((r, i) => ({ ...r, roundNumber: i + 1 }));
  }
  const primary = STATIC_ROUNDS.filter((r) => r.category === theme);
  const rest = STATIC_ROUNDS.filter((r) => r.category !== theme);
  return [...primary, ...rest].slice(0, total).map((r, i) => ({ ...r, roundNumber: i + 1 }));
}
