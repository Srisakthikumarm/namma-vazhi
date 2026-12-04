// English -> Tamil transit glossary and syllable transliterator for Tamil Nadu bus stops & routes

const PHRASE_GLOSSARY: Array<[RegExp, string]> = [
  [/\bM\.?\s*G\.?\s*R\.?\s*Central\b/gi, "எம்.ஜி.ஆர். சென்ட்ரல்"],
  [/\bM\.?\s*G\.?\s*R\.?\s*Koyambedu\b/gi, "எம்.ஜி.ஆர். கோயம்பேடு"],
  [/\bDr\.?\s*M\.?\s*G\.?\s*R\.?\b/gi, "டாக்டர் எம்.ஜி.ஆர்."],
  [/\bPuratchi Thalaivar\b/gi, "புரட்சித் தலைவர்"],
  [/\bIsland Grounds?\b/gi, "தீவுத் திடல்"],
  [/\bRipon Building\b/gi, "ரிப்பன் கட்டிடம்"],
  [/\bFlower Bazz?aa?r\b/gi, "பூக்கடை"],
  [/\bPayaigada Evening Bazz?aa?r\b/gi, "பாய்கடை மாலை பஜார்"],
  [/\bPark Station\b/gi, "பூங்கா ரயில் நிலையம்"],
  [/\bCentral Station\b/gi, "சென்ட்ரல் ரயில் நிலையம்"],
  [/\bEgmore Station\b/gi, "எழும்பூர் ரயில் நிலையம்"],
  [/\bNehru Stadium\b/gi, "நேரு விளையாட்டரங்கம்"],
  [/\bChoolai Post Office\b/gi, "சூளை அஞ்சல் நிலையம்"],
  [/\bMadras Veterinary Hospital\b/gi, "கால்நடை மருத்துவமனை"],
  [/\bRedhills Bus Terminus\b/gi, "செங்குன்றம் பேருந்து முனையம்"],
  [/\bHigh Court\b/gi, "உயர் நீதிமன்றம்"],
  [/\bK\.?\s*Kannadasan Nagar\b/gi, "கவியரசு கண்ணதாசன் நகர்"],
  [/\bKaviarasu Kannadasan Nagar\b/gi, "கவியரசு கண்ணதாசன் நகர்"],
  [/\bBus Terminus\b/gi, "பேருந்து முனையம்"],
  [/\bBus Terminal\b/gi, "பேருந்து முனையம்"],
  [/\bBus Stand\b/gi, "பேருந்து நிலையம்"],
  [/\bBus Station\b/gi, "பேருந்து நிலையம்"],
  [/\bBus Depot\b/gi, "பேருந்து பணிமனை"],
  [/\bBus Stop\b/gi, "பேருந்து நிறுத்தம்"],
  [/\bRailway Station\b/gi, "ரயில் நிலையம்"],
  [/\bPost Office\b/gi, "அஞ்சல் நிலையம்"],
  [/\bPolice Station\b/gi, "காவல் நிலையம்"],
  [/\bHigh School\b/gi, "உயர்நிலைப் பள்ளி"],
  [/\bMatric(?:ulation)? School\b/gi, "மெட்ரிக் பள்ளி"],
  [/\bMain Road\b/gi, "பிரதான சாலை"],
  [/\bT\.?\s*V\.?\s*K\.?\s*Nagar\b/gi, "தி.வி.க. நகர்"],
  [/\bJ\.?\s*J\.?\s*Nagar\b/gi, "ஜெ.ஜெ. நகர்"],
  [/\bT\.?\s*Nagar\b/gi, "தி. நகர்"],
  [/\bM\.?\s*M\.?\s*B\.?\s*T\b/gi, "எம்.எம்.பி.டி"],
  [/\bC\.?\s*M\.?\s*B\.?\s*T\b/gi, "சி.எம்.பி.டி"],
  [/\bK\.?\s*C\.?\s*B\.?\s*T\b/gi, "கிளாம்பாக்கம் முனையம்"],
  [/\bB\.?\s*T\b/gi, "பேருந்து முனையம்"],
  [/\bR\.?\s*S\.?\b/gi, "ரயில் நிலையம்"],
];

const WORD_GLOSSARY: Record<string, string> = {
  chennai: "சென்னை",
  broadway: "பிராட்வே",
  egmore: "எழும்பூர்",
  periyamedu: "பெரியமேடு",
  periamet: "பெரியமேடு",
  perambur: "பெரம்பூர்",
  vyasarpadi: "வியாசர்பாடி",
  royapuram: "ராயபுரம்",
  thiruvottiyur: "திருவொற்றியூர்",
  thiruvanmiyur: "திருவான்மியூர்",
  koyambedu: "கோயம்பேடு",
  guindy: "கிண்டி",
  adyar: "அடையாறு",
  tambaram: "தாம்பரம்",
  velachery: "வேளச்சேரி",
  avadi: "ஆவடி",
  ambattur: "அம்பத்தூர்",
  kolathur: "கொளத்தூர்",
  redhills: "செங்குன்றம்",
  poonamallee: "பூந்தமல்லி",
  kilambakkam: "கிளாம்பாக்கம்",
  pallavan: "பல்லவன்",
  salai: "சாலை",
  simson: "சிம்சன்",
  simpson: "சிம்சன்",
  doveton: "டவுட்டன்",
  choolai: "சூளை",
  jamalia: "ஜமாலியா",
  peravallur: "பெரவள்ளூர்",
  sembiam: "செம்பியம்",
  mangalapuram: "மங்களபுரம்",
  mettupalayam: "மேட்டுப்பாளையம்",
  puliyanthopu: "புளியந்தோப்பு",
  pulianthope: "புளியந்தோப்பு",
  aragadam: "அரகடம்",
  flower: "பூக்கடை",
  evening: "மாலை",
  payaigada: "பாய்கடை",
  loard: "லார்ட்",
  lord: "லார்ட்",
  matric: "மெட்ரிக்",
  police: "காவல்",
  post: "அஞ்சல்",
  office: "அலுவலகம்",
  venus: "வீனஸ்",
  tiruppur: "திருப்பூர்",
  avinashi: "அவிநாசி",
  perumanallur: "பெருமாநல்லூர்",
  kanakkampalayam: "கணக்கம்பாளையம்",
  erode: "ஈரோடு",
  coimbatore: "கோயம்புத்தூர்",
  salem: "சேலம்",
  madurai: "மதுரை",
  trichy: "திருச்சி",
  tiruchirappalli: "திருச்சிராப்பள்ளி",
  tirunelveli: "திருநெல்வேலி",
  vellore: "வேலூர்",
  thanjavur: "தஞ்சாவூர்",
  puducherry: "புதுச்சேரி",
  pondicherry: "பாண்டிச்சேரி",
  kosappur: "கொசப்பூர்",
  east: "கிழக்கு",
  west: "மேற்கு",
  north: "வடக்கு",
  south: "தெற்கு",
  new: "புதிய",
  old: "பழைய",
  nagar: "நகர்",
  puram: "புரம்",
  palayam: "பாளையம்",
  patti: "பட்டி",
  colony: "காலனி",
  road: "சாலை",
  street: "தெரு",
  cross: "குறுக்குத் தெரு",
  market: "மார்க்கெட்",
  bazaar: "பஜார்",
  bazzar: "பஜார்",
  junction: "சந்திப்பு",
  hospital: "மருத்துவமனை",
  college: "கல்லூரி",
  school: "பள்ளி",
  temple: "கோவில்",
  church: "தேவாலயம்",
  mosque: "மசூதி",
  park: "பூங்கா",
  theatre: "திரையரங்கம்",
  cinema: "சினிமா",
  bridge: "பாலம்",
  terminus: "முனையம்",
  terminal: "முனையம்",
  stand: "நிலையம்",
  station: "நிலையம்",
  depot: "பணிமனை",
  stop: "நிறுத்தம்",
  gate: "கேட்",
  tollgate: "சுங்கச்சாவடி",
  circle: "வட்டம்",
  corner: "முனை",
  central: "சென்ட்ரல்",
  bus: "பேருந்து",
  express: "விரைவு",
  ordinary: "சாதாரண",
  route: "வழித்தடம்",
};

const SUFFIX_RULES: Array<[RegExp, string]> = [
  [/palayam$/i, "பாளையம்"],
  [/puram$/i, "புரம்"],
  [/mangalam$/i, "மங்கலம்"],
  [/pakkam$/i, "பாக்கம்"],
  [/kuppam$/i, "குப்பம்"],
  [/thottam$/i, "தோட்டம்"],
  [/chavadi$/i, "சாவடி"],
  [/chettipalayam$/i, "செட்டிபாளையம்"],
  [/pettai$/i, "பேட்டை"],
  [/patti$/i, "பட்டி"],
  [/kulam$/i, "குளம்"],
  [/nallur$/i, "நல்லூர்"],
  [/allur$/i, "அல்லூர்"],
  [/ur$/i, "ஊர்"],
  [/oor$/i, "ஊர்"],
  [/medu$/i, "மேடு"],
  [/nadu$/i, "நாடு"],
  [/nagar$/i, "நகர்"],
  [/salai$/i, "சாலை"],
];

const LETTER_INITIALS: Record<string, string> = {
  A: "ஏ", B: "பி", C: "சி", D: "டி", E: "இ", F: "எஃப்", G: "ஜி",
  H: "எச்", I: "ஐ", J: "ஜெ", K: "கே", L: "எல்", M: "எம்", N: "என்",
  O: "ஓ", P: "பி", Q: "க்யூ", R: "ஆர்", S: "எஸ்", T: "டி", U: "யூ",
  V: "வி", W: "டபிள்யூ", X: "எக்ஸ்", Y: "ஒய்", Z: "இசட்",
};

const INDEPENDENT_VOWELS: Array<[string, string]> = [
  ["aa", "ஆ"], ["ai", "ஐ"], ["au", "ஔ"], ["ee", "ஈ"], ["oo", "ஊ"],
  ["ou", "ஔ"], ["a", "அ"], ["e", "எ"], ["i", "இ"], ["o", "ஒ"], ["u", "உ"],
];

const VOWEL_SIGNS: Array<[string, string]> = [
  ["aa", "ா"], ["ai", "ை"], ["au", "ௌ"], ["ee", "ீ"], ["oo", "ூ"],
  ["ou", "ௌ"], ["a", ""], ["e", "ெ"], ["i", "ி"], ["o", "ொ"], ["u", "ு"],
];

const CONSONANTS: Array<[string, string]> = [
  ["zh", "ழ"],
  ["th", "த"], ["dh", "த"], ["sh", "ஷ"], ["ch", "ச"], ["ph", "ப"],
  ["bh", "ப"], ["kh", "க"], ["gh", "க"], ["k", "க"], ["c", "க"],
  ["g", "க"], ["j", "ஜ"], ["t", "ட"], ["d", "ட"], ["n", "ன"],
  ["p", "ப"], ["b", "ப"], ["f", "ப"], ["m", "ம"], ["y", "ய"],
  ["r", "ர"], ["l", "ல"], ["v", "வ"], ["w", "வ"], ["s", "ச"],
  ["z", "ச"], ["h", "ஹ"],
];

function transliterateWordPhonetic(word: string): string {
  const clean = word.trim();
  if (!clean) return "";
  if (/[\u0B80-\u0BFF]/.test(clean)) return clean;

  // Handle acronyms / initials like "M.G.R.", "P1", "J.J."
  if (/^[A-Za-z](\.[A-Za-z])+\.?$/.test(clean)) {
    return clean
      .split(".")
      .filter(Boolean)
      .map((ch) => LETTER_INITIALS[ch.toUpperCase()] ?? ch)
      .join(".");
  }
  if (/^[A-Z]\d+$/.test(clean)) {
    return `${LETTER_INITIALS[clean[0]] ?? clean[0]}${clean.slice(1)}`;
  }

  const lower = clean.toLowerCase();
  if (WORD_GLOSSARY[lower]) return WORD_GLOSSARY[lower];

  // Check well-known Tamil place suffixes first
  for (const [rx, taSuffix] of SUFFIX_RULES) {
    if (rx.test(lower) && lower.length > 4) {
      const stem = lower.replace(rx, "");
      if (stem.length >= 2) {
        return `${transliterateWordPhonetic(stem)}${taSuffix}`;
      }
    }
  }

  let out = "";
  let i = 0;
  while (i < lower.length) {
    const rest = lower.slice(i);
    if (!/[a-z]/.test(rest[0])) {
      out += rest[0];
      i += 1;
      continue;
    }

    const cMatch = CONSONANTS.find(([en]) => rest.startsWith(en));
    if (cMatch) {
      const [cEn, cTa] = cMatch;
      i += cEn.length;
      const afterC = lower.slice(i);
      const vMatch = VOWEL_SIGNS.find(([en]) => afterC.startsWith(en));
      if (vMatch) {
        out += cTa + vMatch[1];
        i += vMatch[0].length;
      } else {
        out += `${cTa}்`;
      }
      continue;
    }

    const vMatch = INDEPENDENT_VOWELS.find(([en]) => rest.startsWith(en));
    if (vMatch) {
      out += vMatch[1];
      i += vMatch[0].length;
      continue;
    }

    out += rest[0];
    i += 1;
  }

  return out;
}

/**
 * Convert English bus stop, place, or route names into readable Tamil script
 * when Tamil UI language mode is active. Preserves Tamil text if already present.
 */
export function toTamilPlaceText(raw: string): string {
  const input = raw.trim();
  if (!input) return "";
  if (/[\u0B80-\u0BFF]/.test(input)) return input;

  let text = input;
  // Replace multi-word glossary phrases with temporary tokens so subsequent word pass won't double-convert
  const tokens: string[] = [];
  for (const [rx, taPhrase] of PHRASE_GLOSSARY) {
    text = text.replace(rx, () => {
      const id = `@@T${tokens.length}@@`;
      tokens.push(taPhrase);
      return id;
    });
  }

  const converted = text
    .split(/(\s+|,|\/|-|→|\(|\))/)
    .map((part) => {
      const tokMatch = part.match(/^@@T(\d+)@@$/);
      if (tokMatch) return tokens[Number(tokMatch[1])] ?? part;
      if (/^(\s+|,|\/|-|→|\(|\)|\d+)$/.test(part)) return part;
      // Preserve bus route codes with digits mixed cleanly or pure uppercase codes
      if (/^\d+[A-Za-z]{0,2}$/.test(part)) return part;
      return transliterateWordPhonetic(part);
    })
    .join("");

  return converted.replace(/@@T(\d+)@@/g, (_, idx) => tokens[Number(idx)] ?? "");
}

const REVERSE_TAMIL_PHRASES: Array<[string, string]> = [
  ["செங்குன்றம் பேருந்து முனையம்", "Redhills Bus Terminus"],
  ["எம்.ஜி.ஆர். சென்ட்ரல்", "M.G.R. Central"],
  ["தீவுத் திடல்", "Island Ground"],
  ["ரிப்பன் கட்டிடம்", "Ripon Building"],
  ["பிராட்வே", "Broadway"],
  ["பெரியமேடு", "Periyamedu"],
  ["பூக்கடை", "Flower Bazaar"],
  ["தி.வி.க. நகர்", "T.V.K. Nagar"],
  ["பூங்கா ரயில் நிலையம்", "Park Station"],
];

/**
 * Best-effort reverse lookup for previously saved Tamil glossary labels when switching back to English.
 */
export function fromTamilGlossaryText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || !/[\u0B80-\u0BFF]/.test(trimmed)) return trimmed;
  for (const [ta, en] of REVERSE_TAMIL_PHRASES) {
    if (trimmed === ta) return en;
  }
  return trimmed;
}
