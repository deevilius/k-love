/** Die Zeichen und wie sie auseinander hervorgehen (Buchstaben-Familien). */

// ---------- Die Zeichen ----------

export interface Letter {
  ch: string
  /** Romanisierung, wie sie in den Antworten steht */
  rom: string
  /** Wird für die Aussprache vorgelesen (ein einzelnes Zeichen liest die Sprachausgabe als Namen) */
  say: string
  hint: string
  kind: 'vowel' | 'consonant'
}

const L = (ch: string, rom: string, say: string, hint: string, kind: Letter['kind']): Letter => ({ ch, rom, say, hint, kind })

export const LETTERS: Letter[] = [
  // Grundvokale
  L('ㅏ', 'a', '아', 'a wie in „Mama“ – der Strich zeigt nach rechts', 'vowel'),
  L('ㅓ', 'eo', '어', 'offenes o wie in „Post“ – der Strich zeigt nach links', 'vowel'),
  L('ㅗ', 'o', '오', 'geschlossenes o wie in „Ofen“ – der Strich zeigt nach oben', 'vowel'),
  L('ㅜ', 'u', '우', 'u wie in „Hut“ – der Strich zeigt nach unten', 'vowel'),
  L('ㅡ', 'eu', '으', 'ein u mit breit gezogenen Lippen, wie beim Lächeln', 'vowel'),
  L('ㅣ', 'i', '이', 'i wie in „Bibel“ – ein aufrechter Strich', 'vowel'),
  // Erste Konsonanten
  L('ㄱ', 'g / k', '가', 'zwischen g und k – sieht aus wie ein Haken', 'consonant'),
  L('ㄴ', 'n', '나', 'n wie in „Nase“ – die Zunge liegt hinter den Zähnen', 'consonant'),
  L('ㄷ', 'd / t', '다', 'zwischen d und t – ㄴ mit einem Dach', 'consonant'),
  L('ㄹ', 'r / l', '라', 'zwischen r und l – am Silbenende ein l', 'consonant'),
  L('ㅁ', 'm', '마', 'm – ein Viereck wie ein geschlossener Mund', 'consonant'),
  L('ㅂ', 'b / p', '바', 'zwischen b und p – sieht aus wie ein kleiner Eimer', 'consonant'),
  L('ㅅ', 's', '사', 's – wie ein Zelt; vor ㅣ eher „sch“', 'consonant'),
  L('ㅇ', 'stumm / ng', '아', 'am Silbenanfang stumm, am Ende „ng“ wie in „lang“', 'consonant'),
  // Behauchte Konsonanten
  L('ㅈ', 'j', '자', 'ein weiches „dsch“ wie in „Dschungel“', 'consonant'),
  L('ㅊ', 'ch', '차', 'ㅈ mit Strich obendrauf – ein behauchtes „tsch“', 'consonant'),
  L('ㅋ', 'k', '카', 'ㄱ mit Extrastrich – ein k mit Hauch', 'consonant'),
  L('ㅌ', 't', '타', 'ㄷ mit Extrastrich – ein t mit Hauch', 'consonant'),
  L('ㅍ', 'p', '파', 'ein p mit Hauch', 'consonant'),
  L('ㅎ', 'h', '하', 'h wie in „Haus“ – ein Männchen mit Hut', 'consonant'),
  // Vokale mit j
  L('ㅑ', 'ya', '야', 'ㅏ mit zweitem Strich – ein j davor: „ja“', 'vowel'),
  L('ㅕ', 'yeo', '여', 'ㅓ mit zweitem Strich – „jo“ mit offenem o', 'vowel'),
  L('ㅛ', 'yo', '요', 'ㅗ mit zweitem Strich – „jo“', 'vowel'),
  L('ㅠ', 'yu', '유', 'ㅜ mit zweitem Strich – „ju“', 'vowel'),
  L('ㅐ', 'ae', '애', 'ä wie in „Bär“', 'vowel'),
  L('ㅔ', 'e', '에', 'e wie in „Bett“ – klingt heute fast wie ㅐ', 'vowel'),
  // Doppelkonsonanten
  L('ㄲ', 'kk', '까', 'doppeltes ㄱ – ein hartes, angespanntes k ohne Hauch', 'consonant'),
  L('ㄸ', 'tt', '따', 'doppeltes ㄷ – ein hartes, angespanntes t ohne Hauch', 'consonant'),
  L('ㅃ', 'pp', '빠', 'doppeltes ㅂ – ein hartes, angespanntes p ohne Hauch (wie in 오빠)', 'consonant'),
  L('ㅆ', 'ss', '싸', 'doppeltes ㅅ – ein scharfes, gespanntes s', 'consonant'),
  L('ㅉ', 'jj', '짜', 'doppeltes ㅈ – ein hartes „tz“ (wie in 진짜)', 'consonant'),
  // Zusammengesetzte Vokale
  L('ㅒ', 'yae', '얘', 'ㅐ mit zweitem Strich – „jä“', 'vowel'),
  L('ㅖ', 'ye', '예', 'ㅔ mit zweitem Strich – „je“', 'vowel'),
  L('ㅘ', 'wa', '와', 'ㅗ + ㅏ – „wa“', 'vowel'),
  L('ㅙ', 'wae', '왜', 'ㅗ + ㅐ – „wä“ (왜? = warum?)', 'vowel'),
  L('ㅚ', 'oe', '외', 'ㅗ + ㅣ – klingt heute wie „we“', 'vowel'),
  L('ㅝ', 'wo', '워', 'ㅜ + ㅓ – „wo“ mit offenem o', 'vowel'),
  L('ㅞ', 'we', '웨', 'ㅜ + ㅔ – „we“', 'vowel'),
  L('ㅟ', 'wi', '위', 'ㅜ + ㅣ – „wi“', 'vowel'),
  L('ㅢ', 'ui', '의', 'ㅡ + ㅣ – beide schnell hintereinander', 'vowel'),
]

export const letter = (ch: string) => LETTERS.find((l) => l.ch === ch)

export const BASIC_CONSONANTS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'

/** Zeichen, die man leicht verwechselt – kommen als Ablenker bevorzugt dran (Kontrast schärft den Blick) */
const CONFUSABLE = ['ㄱㅋㄲ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅈㅊㅉ', 'ㅅㅆ', 'ㄴㄹ', 'ㅓㅗ', 'ㅜㅡ', 'ㅏㅓ', 'ㅐㅔ', 'ㅑㅕ', 'ㅕㅛ', 'ㅛㅠ', 'ㅒㅖ', 'ㅙㅚㅞ', 'ㅘㅝ']
export const confusables = (ch: string) => [...new Set(CONFUSABLE.filter((g) => g.includes(ch)).flatMap((g) => [...g]))].filter((c) => c !== ch)

// ---------- Buchstaben-Familien ----------

/** Eine Konsonanten-Familie: Zeichen, die an derselben Stelle im Mund entstehen */
export interface ConsonantFamily {
  /** Grundform – sie zeigt die Mundstellung */
  base: string
  /** Alle Zeichen der Familie (Grundstufe, ohne Doppelkonsonanten) */
  members: string
  /** Wo im Mund, kurz (auch Antwort im Quiz) */
  place: string
  /** Was die Grundform abbildet */
  picture: string
}

export const CONSONANT_FAMILIES: ConsonantFamily[] = [
  { base: 'ㄱ', members: 'ㄱㅋ', place: 'Zunge hinten', picture: 'ㄱ zeigt die Zunge von der Seite: Hinten hebt sie sich an den Gaumen.' },
  { base: 'ㄴ', members: 'ㄴㄷㅌㄹ', place: 'Zungenspitze', picture: 'ㄴ zeigt die Zungenspitze, die oben hinter die Zähne tippt. ㄹ gehört dazu, sieht aber eigen aus.' },
  { base: 'ㅁ', members: 'ㅁㅂㅍ', place: 'Lippen', picture: 'ㅁ ist der geschlossene Mund.' },
  { base: 'ㅅ', members: 'ㅅㅈㅊ', place: 'Zähne', picture: 'ㅅ ist ein Zahn – die Luft zischt daran vorbei.' },
  { base: 'ㅇ', members: 'ㅇㅎ', place: 'Rachen', picture: 'ㅇ ist der offene Rachen.' },
]

/** Wie ein Zeichen aus einem anderen entsteht */
export interface LetterStep {
  from: string
  to: string
  /** Was dazukommt, z. B. „ein Strich“ */
  add: string
  /** Was das am Klang ändert */
  effect: string
}

export const LETTER_STEPS: LetterStep[] = [
  { from: 'ㄱ', to: 'ㅋ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㄴ', to: 'ㄷ', add: 'ein Strich obendrauf', effect: 'die Zunge schließt kurz ab' },
  { from: 'ㄷ', to: 'ㅌ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㅁ', to: 'ㅂ', add: 'zwei Striche nach oben', effect: 'die Lippen springen auf' },
  { from: 'ㅂ', to: 'ㅍ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㅅ', to: 'ㅈ', add: 'ein Strich obendrauf', effect: 'aus „s“ wird „dsch“' },
  { from: 'ㅈ', to: 'ㅊ', add: 'ein Strich', effect: 'mit Hauch' },
  { from: 'ㅇ', to: 'ㅎ', add: 'ein Hut', effect: 'aus dem Rachen kommt ein Hauch: h' },
  { from: 'ㅏ', to: 'ㅑ', add: 'ein zweiter Strich', effect: 'ein j davor: ja' },
  { from: 'ㅓ', to: 'ㅕ', add: 'ein zweiter Strich', effect: 'ein j davor: jo (offen)' },
  { from: 'ㅗ', to: 'ㅛ', add: 'ein zweiter Strich', effect: 'ein j davor: jo' },
  { from: 'ㅜ', to: 'ㅠ', add: 'ein zweiter Strich', effect: 'ein j davor: ju' },
  { from: 'ㅏ', to: 'ㅐ', add: 'ein ㅣ dahinter', effect: 'aus a wird ä' },
  { from: 'ㅓ', to: 'ㅔ', add: 'ein ㅣ dahinter', effect: 'aus offenem o wird e' },
]

/** Doppelkonsonanten: doppelt geschrieben = hart und angespannt (für Einführung und Tafel, nicht im Familien-Quiz) */
export const DOUBLE_STEPS: [string, string][] = [
  ['ㄱ', 'ㄲ'],
  ['ㄷ', 'ㄸ'],
  ['ㅂ', 'ㅃ'],
  ['ㅅ', 'ㅆ'],
  ['ㅈ', 'ㅉ'],
]

export const familyOf = (ch: string) => CONSONANT_FAMILIES.find((f) => f.members.includes(ch))
export const stepTo = (ch: string) => LETTER_STEPS.find((s) => s.to === ch)

/** Alles, was die Familien-Stufe abfragt: jeder Konsonant (Mundstellung) und jedes abgeleitete Zeichen */
export const FAMILY_ITEMS: string[] = [...new Set([...CONSONANT_FAMILIES.flatMap((f) => [...f.members]), ...LETTER_STEPS.map((s) => s.to)])]

export const BASIC_LETTERS = [...BASIC_CONSONANTS, ...'ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠㅐㅔ']

export const stepText = (s: LetterStep) => `${s.from} + ${s.add} = ${s.to}: ${s.effect}.`
