/**
 * Lerninhalte für den Koreanisch-Trainer: Wörter, Sätze und Emojis.
 * Nur Daten – die Logik steht in hangul.ts.
 */

export interface Word {
  ko: string
  rom: string
  de: string
  /** Merkhilfe für die Lernkarte */
  hint?: string
}

/** Wörter, die man aus Dramen kennt */
export const DRAMA_WORDS: Word[] = [
  { ko: '사랑해', rom: 'saranghae', de: 'Ich liebe dich' },
  { ko: '대박', rom: 'daebak', de: 'Wahnsinn! Der Hammer!' },
  { ko: '괜찮아', rom: 'gwaenchana', de: 'Alles okay / Ist schon gut' },
  { ko: '오빠', rom: 'oppa', de: 'älterer Bruder – oder Freund (sagt eine Frau)' },
  { ko: '언니', rom: 'eonni', de: 'ältere Schwester (sagt eine Frau)' },
  { ko: '누나', rom: 'nuna', de: 'ältere Schwester (sagt ein Mann)' },
  { ko: '형', rom: 'hyeong', de: 'älterer Bruder (sagt ein Mann)' },
  { ko: '진짜', rom: 'jinjja', de: 'Echt? / Wirklich!' },
  { ko: '아이고', rom: 'aigo', de: 'Ach je!' },
  { ko: '화이팅', rom: 'hwaiting', de: 'Du schaffst das!' },
  { ko: '미안해', rom: 'mianhae', de: 'Es tut mir leid' },
  { ko: '고마워', rom: 'gomawo', de: 'Danke' },
  { ko: '안녕', rom: 'annyeong', de: 'Hallo / Tschüss' },
  { ko: '미쳤어', rom: 'michyeosseo', de: 'Bist du verrückt?' },
  { ko: '뭐야', rom: 'mwoya', de: 'Was soll das?' },
  { ko: '가지 마', rom: 'gaji ma', de: 'Geh nicht!' },
  { ko: '보고 싶어', rom: 'bogo sipeo', de: 'Ich vermisse dich' },
  { ko: '잘 자', rom: 'jal ja', de: 'Schlaf gut' },
  { ko: '선배', rom: 'seonbae', de: 'älterer Kollege / Kommilitone' },
  { ko: '회장님', rom: 'hoejangnim', de: 'Herr Vorsitzender (der Konzernchef)' },
  { ko: '엄마', rom: 'eomma', de: 'Mama' },
  { ko: '아빠', rom: 'appa', de: 'Papa' },
  { ko: '아저씨', rom: 'ajeossi', de: 'Onkel / älterer Herr' },
  { ko: '아줌마', rom: 'ajumma', de: 'Tante / ältere Frau' },
  { ko: '소주', rom: 'soju', de: 'Soju' },
  { ko: '라면', rom: 'ramyeon', de: 'Instantnudeln' },
  { ko: '치맥', rom: 'chimaek', de: 'Brathähnchen und Bier' },
  { ko: '우리', rom: 'uri', de: 'wir / unser' },
  { ko: '약속', rom: 'yaksok', de: 'Versprechen' },
  { ko: '첫사랑', rom: 'cheotsarang', de: 'erste Liebe' },
  { ko: '운명', rom: 'unmyeong', de: 'Schicksal' },
  { ko: '비밀', rom: 'bimil', de: 'Geheimnis' },
  { ko: '질투', rom: 'jiltu', de: 'Eifersucht' },
  { ko: '반말', rom: 'banmal', de: 'lockere Du-Sprache' },
  { ko: '귀여워', rom: 'gwiyeowo', de: 'Süß!' },
  { ko: '헐', rom: 'heol', de: 'Krass! / Oh nein!' },
]

/** Themen-Wortschatz für die Bedeutungs-Stufen („Was heißt das?“) */
export const POLITE_WORDS: Word[] = [
  { ko: '안녕하세요', rom: 'annyeonghaseyo', de: 'Guten Tag (höflich)' },
  { ko: '감사합니다', rom: 'gamsahamnida', de: 'Vielen Dank' },
  { ko: '죄송합니다', rom: 'joesonghamnida', de: 'Entschuldigung (sehr höflich)' },
  { ko: '네', rom: 'ne', de: 'Ja' },
  { ko: '아니요', rom: 'aniyo', de: 'Nein' },
  { ko: '주세요', rom: 'juseyo', de: 'Bitte geben Sie mir …' },
  { ko: '잠깐만요', rom: 'jamkkanmanyo', de: 'Einen Moment bitte' },
  { ko: '여보세요', rom: 'yeoboseyo', de: 'Hallo? (am Telefon)' },
  { ko: '맛있어요', rom: 'masisseoyo', de: 'Das ist lecker' },
  { ko: '안녕히 가세요', rom: 'annyeonghi gaseyo', de: 'Auf Wiedersehen' },
  { ko: '어서 오세요', rom: 'eoseo oseyo', de: 'Herzlich willkommen' },
  { ko: '잘 먹겠습니다', rom: 'jal meokgetseumnida', de: 'Guten Appetit (vor dem Essen)' },
]

export const FOOD_WORDS: Word[] = [
  { ko: '밥', rom: 'bap', de: 'Reis / Essen' },
  { ko: '물', rom: 'mul', de: 'Wasser' },
  { ko: '떡볶이', rom: 'tteokbokki', de: 'scharfe Reiskuchen' },
  { ko: '김밥', rom: 'gimbap', de: 'Reisrolle mit Seetang' },
  { ko: '비빔밥', rom: 'bibimbap', de: 'Reis mit gemischtem Gemüse' },
  { ko: '불고기', rom: 'bulgogi', de: 'mariniertes Rindfleisch' },
  { ko: '삼겹살', rom: 'samgyeopsal', de: 'gegrillter Schweinebauch' },
  { ko: '맥주', rom: 'maekju', de: 'Bier' },
  { ko: '커피', rom: 'keopi', de: 'Kaffee' },
  { ko: '우유', rom: 'uyu', de: 'Milch' },
  { ko: '딸기', rom: 'ttalgi', de: 'Erdbeere' },
  { ko: '빵', rom: 'ppang', de: 'Brot' },
  { ko: '고기', rom: 'gogi', de: 'Fleisch' },
]

export const FEELING_WORDS: Word[] = [
  { ko: '행복해', rom: 'haengbokhae', de: 'Ich bin glücklich' },
  { ko: '슬퍼', rom: 'seulpeo', de: 'Ich bin traurig' },
  { ko: '화났어', rom: 'hwanasseo', de: 'Ich bin wütend' },
  { ko: '무서워', rom: 'museowo', de: 'Ich habe Angst' },
  { ko: '설레', rom: 'seolle', de: 'Mein Herz klopft (vor Aufregung)' },
  { ko: '배고파', rom: 'baegopa', de: 'Ich habe Hunger' },
  { ko: '피곤해', rom: 'pigonhae', de: 'Ich bin müde' },
  { ko: '좋아해', rom: 'joahae', de: 'Ich mag dich' },
  { ko: '싫어', rom: 'sileo', de: 'Ich will nicht! / Mag ich nicht' },
  { ko: '심심해', rom: 'simsimhae', de: 'Mir ist langweilig' },
  { ko: '부끄러워', rom: 'bukkeureowo', de: 'Ich bin verlegen' },
  { ko: '외로워', rom: 'oerowo', de: 'Ich bin einsam' },
  { ko: '아파', rom: 'apa', de: 'Es tut weh' },
]

/** Koreanische Zahlwörter (zum Zählen und für das Alter) */
export const NUMBER_WORDS: Word[] = [
  { ko: '하나', rom: 'hana', de: 'eins (1)', hint: '„Hanna“ ist die Nummer eins.' },
  { ko: '둘', rom: 'dul', de: 'zwei (2)', hint: 'Zwei Tulpen – „dul“ klingt wie der Anfang von Tulpe.' },
  { ko: '셋', rom: 'set', de: 'drei (3)', hint: 'Ein Set aus drei Teilen.' },
  { ko: '넷', rom: 'net', de: 'vier (4)', hint: 'Vier ist nett – „net“. Reimt sich auf 셋 (3).' },
  { ko: '다섯', rom: 'daseot', de: 'fünf (5)', hint: '„Da sitzt“ die Fünf. Achtung: Fünf und sechs reimen sich.' },
  { ko: '여섯', rom: 'yeoseot', de: 'sechs (6)', hint: 'Wie 다섯 (5), nur mit „yeo“ vorne: 다섯 → 여섯.' },
  { ko: '일곱', rom: 'ilgop', de: 'sieben (7)', hint: '„Il-gop“ – sieben Igel hoppeln.' },
  { ko: '여덟', rom: 'yeodeol', de: 'acht (8)', hint: 'Fängt wie 여섯 (6) mit „yeo“ an – „yeo-deol“, gib acht!' },
  { ko: '아홉', rom: 'ahop', de: 'neun (9)', hint: '„A-hop“ – neunmal hopp.' },
  { ko: '열', rom: 'yeol', de: 'zehn (10)', hint: 'Kurz und rund wie die Zehn: „yeol“.' },
]

// ---------- Emojis (Bild + Wort merkt man sich besser) ----------

const EMOJI: Record<string, string> = {
  사랑해: '💗', 대박: '🤯', 괜찮아: '🤗', 오빠: '👦', 언니: '👩', 누나: '👩', 형: '👨', 진짜: '😲', 아이고: '😩', 화이팅: '💪',
  미안해: '🙇', 고마워: '🙏', 안녕: '👋', 미쳤어: '🤪', 뭐야: '😠', '가지 마': '🥺', '보고 싶어': '💭', '잘 자': '😴', 선배: '🎓',
  회장님: '🏢', 엄마: '👩‍👧', 아빠: '👨‍👧', 아저씨: '🧔', 아줌마: '👵', 소주: '🍶', 라면: '🍜', 치맥: '🍗', 우리: '👫', 약속: '🤙',
  첫사랑: '💘', 운명: '✨', 비밀: '🤫', 질투: '😤', 반말: '🗣️', 귀여워: '🥰', 헐: '😱',
  안녕하세요: '🙋', 감사합니다: '🙏', 죄송합니다: '🙇', 네: '👍', 아니요: '👎', 주세요: '🤲', 잠깐만요: '✋', 여보세요: '📞',
  맛있어요: '😋', '안녕히 가세요': '👋', '어서 오세요': '🚪', '잘 먹겠습니다': '🥢',
  밥: '🍚', 물: '💧', 떡볶이: '🌶️', 김밥: '🍙', 비빔밥: '🥗', 불고기: '🥩', 삼겹살: '🥓', 맥주: '🍺', 커피: '☕', 우유: '🥛',
  딸기: '🍓', 빵: '🍞', 고기: '🍖',
  행복해: '😊', 슬퍼: '😢', 화났어: '😡', 무서워: '😨', 설레: '💓', 배고파: '🤤', 피곤해: '🥱', 좋아해: '😍', 싫어: '🙅',
  심심해: '😑', 부끄러워: '😳', 외로워: '🥀', 아파: '🤕',
  하나: '1️⃣', 둘: '2️⃣', 셋: '3️⃣', 넷: '4️⃣', 다섯: '5️⃣', 여섯: '6️⃣', 일곱: '7️⃣', 여덟: '8️⃣', 아홉: '9️⃣', 열: '🔟',
}

export const emojiFor = (ko: string): string | undefined => EMOJI[ko]

// ---------- Drama-Sätze ----------

export interface Sentence {
  ko: string
  de: string
  /** Wörter in der richtigen Reihenfolge, jeweils mit Bedeutung */
  tokens: { ko: string; de: string }[]
}

const S = (de: string, ...pairs: [string, string][]): Sentence => ({
  ko: pairs.map(([ko]) => ko).join(' '),
  de,
  tokens: pairs.map(([ko, d]) => ({ ko, de: d })),
})

/** Kurze, alltägliche Sätze, wie sie in fast jedem Drama fallen. Wortstellung möglichst eindeutig. */
export const DRAMA_SENTENCES: Sentence[] = [
  // kurz: zwei bis drei Wörter
  S('Oppa, wo bist du?', ['오빠,', 'Oppa'], ['어디야?', 'wo bist du?']),
  S('Ich mag dich.', ['나는', 'ich'], ['너를', 'dich'], ['좋아해', 'mag']),
  S('Das ist echt lecker!', ['이거', 'das hier'], ['진짜', 'echt'], ['맛있어', 'lecker']),
  S('Wollen wir zusammen essen?', ['같이', 'zusammen'], ['밥', 'Essen'], ['먹을래?', 'essen wollen?']),
  S('Ich bringe dich nach Hause.', ['집에', 'nach Hause'], ['데려다줄게', 'bringe ich dich']),
  S('Verlass mich nicht.', ['나', 'mich'], ['버리지', 'verlassen'], ['마', 'tu nicht']),
  S('Ich habe dich vermisst.', ['보고', 'sehen'], ['싶었어', 'wollte ich']),
  S('Bis morgen!', ['내일', 'morgen'], ['봐', 'sehen wir uns']),
  S('Wie heißt du? (höflich)', ['이름이', 'der Name'], ['뭐예요?', 'ist was?']),
  S('Alles gut, ich bin doch da.', ['괜찮아,', 'alles gut'], ['내가', 'ich'], ['있잖아', 'bin doch da']),
  S('Lass uns Schluss machen.', ['우리', 'wir'], ['헤어지자', 'trennen uns']),
  S('Lüg mich nicht an.', ['나한테', 'mich / mir'], ['거짓말하지', 'anlügen'], ['마', 'tu nicht']),
  // länger: vier bis fünf Wörter
  S('Warum gehst du nicht ans Telefon?', ['왜', 'warum'], ['전화', 'Telefon'], ['안', 'nicht'], ['받아?', 'nimmst du ab?']),
  S('Ich habe gerade so einen Hunger.', ['나', 'ich'], ['지금', 'jetzt'], ['너무', 'so sehr'], ['배고파', 'habe Hunger']),
  S('Du siehst heute wirklich hübsch aus.', ['오늘', 'heute'], ['정말', 'wirklich'], ['예뻐', 'hübsch'], ['보여', 'siehst aus']),
  S('Wegen dir konnte ich nicht schlafen.', ['너', 'du'], ['때문에', 'wegen'], ['잠을', 'Schlaf'], ['못', 'nicht können'], ['잤어', 'schlief']),
  S('Lass uns morgen wieder treffen.', ['우리', 'wir'], ['내일', 'morgen'], ['다시', 'wieder'], ['만나자', 'treffen uns']),
  S('Ohne dich kann ich nicht leben.', ['나는', 'ich'], ['너', 'du'], ['없이', 'ohne'], ['못', 'nicht können'], ['살아', 'lebe']),
  S('Dieses Drama ist echt spannend.', ['이', 'dieses'], ['드라마', 'Drama'], ['진짜', 'echt'], ['재밌어', 'macht Spaß']),
  S('Ich werde dich beschützen.', ['내가', 'ich'], ['너를', 'dich'], ['지켜', 'beschützen'], ['줄게', 'werde ich']),
  S('Ich habe dieses Wochenende Zeit.', ['저', 'ich (höflich)'], ['이번', 'dieses'], ['주말에', 'am Wochenende'], ['시간', 'Zeit'], ['있어요', 'habe']),
  S('Der Vorsitzende ist gerade in einer Besprechung.', ['회장님이', 'der Vorsitzende'], ['지금', 'jetzt'], ['회의', 'Besprechung'], ['중이에요', 'ist gerade in']),
]
