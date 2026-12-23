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

/** Weiter zählen: zehn plus Einer, dann 스물 */
export const NUMBER_WORDS_2: Word[] = [
  { ko: '열하나', rom: 'yeolhana', de: 'elf (11)', hint: '열 (10) + 하나 (1) – zehn und eins.' },
  { ko: '열둘', rom: 'yeoldul', de: 'zwölf (12)', hint: '열 (10) + 둘 (2).' },
  { ko: '열셋', rom: 'yeolset', de: 'dreizehn (13)', hint: '열 (10) + 셋 (3).' },
  { ko: '열넷', rom: 'yeollet', de: 'vierzehn (14)', hint: '열 (10) + 넷 (4). Beim Sprechen verschmilzt das n mit dem l: „yeol-let“.' },
  { ko: '열다섯', rom: 'yeoldaseot', de: 'fünfzehn (15)', hint: '열 (10) + 다섯 (5).' },
  { ko: '열여섯', rom: 'yeollyeoseot', de: 'sechzehn (16)', hint: '열 (10) + 여섯 (6). Dazwischen hörst du ein zweites l: „yeol-lyeo-seot“.' },
  { ko: '열일곱', rom: 'yeorilgop', de: 'siebzehn (17)', hint: '열 (10) + 일곱 (7). Das ㄹ rutscht zur nächsten Silbe: „yeo-ril-gop“.' },
  { ko: '열여덟', rom: 'yeollyeodeol', de: 'achtzehn (18)', hint: '열 (10) + 여덟 (8). Wie bei 열여섯 (16) hörst du ein zweites l.' },
  { ko: '열아홉', rom: 'yeorahop', de: 'neunzehn (19)', hint: '열 (10) + 아홉 (9). Das ㄹ rutscht zur nächsten Silbe: „yeo-ra-hop“.' },
  { ko: '스물', rom: 'seumul', de: 'zwanzig (20)', hint: 'Ein ganz neues Wort – 열 kommt darin nicht mehr vor.' },
]

/** Koreanische Zehner: 열 und 스물 zur Wiederholung, dann die neuen bis 백 */
export const TENS_WORDS: Word[] = [
  ...NUMBER_WORDS.filter((w) => w.ko === '열'),
  ...NUMBER_WORDS_2.filter((w) => w.ko === '스물'),
  { ko: '서른', rom: 'seoreun', de: 'dreißig (30)', hint: 'Ein eigenes Wort, ohne 셋 (3) darin. 서른 und 마흔 (40) enden beide auf „-eun“.' },
  { ko: '마흔', rom: 'maheun', de: 'vierzig (40)', hint: '„Ma-heun“ – reimt sich auf 일흔 (70) und 아흔 (90).' },
  { ko: '쉰', rom: 'swin', de: 'fünfzig (50)', hint: 'Der einzige Zehner nach der 10 mit nur einer Silbe – kurz wie „Swing“ ohne g.' },
  { ko: '예순', rom: 'yesun', de: 'sechzig (60)', hint: 'Fängt ähnlich an wie 여섯 (6): „ye-sun“.' },
  { ko: '일흔', rom: 'ilheun', de: 'siebzig (70)', hint: 'Fängt an wie 일곱 (7): 일곱 → 일흔.' },
  { ko: '여든', rom: 'yeodeun', de: 'achtzig (80)', hint: 'Fängt an wie 여덟 (8): 여덟 → 여든.' },
  { ko: '아흔', rom: 'aheun', de: 'neunzig (90)', hint: 'Fängt an wie 아홉 (9): 아홉 → 아흔.' },
  { ko: '백', rom: 'baek', de: 'hundert (100)', hint: 'Hier treffen sich beide Zahlensysteme: 백 gilt immer, egal was du zählst.' },
]

/** Zusammengesetzte Zahlen 21–99: Auswahl, in der jeder Zehner und jeder Einer vorkommt */
export const NUMBER_WORDS_3: Word[] = [
  { ko: '스물하나', rom: 'seumulhana', de: 'einundzwanzig (21)', hint: '스물 (20) + 하나 (1) – erst der Zehner, dann der Einer.' },
  { ko: '스물둘', rom: 'seumuldul', de: 'zweiundzwanzig (22)', hint: '스물 (20) + 둘 (2).' },
  { ko: '스물다섯', rom: 'seumuldaseot', de: 'fünfundzwanzig (25)', hint: '스물 (20) + 다섯 (5).' },
  { ko: '스물아홉', rom: 'seumurahop', de: 'neunundzwanzig (29)', hint: '스물 (20) + 아홉 (9). Das ㄹ rutscht zur nächsten Silbe: „seu-mu-ra-hop“.' },
  { ko: '서른셋', rom: 'seoreunset', de: 'dreiunddreißig (33)', hint: '서른 (30) + 셋 (3).' },
  { ko: '서른여섯', rom: 'seoreunnyeoseot', de: 'sechsunddreißig (36)', hint: '서른 (30) + 여섯 (6). Dazwischen hörst du ein zweites n: „seo-reun-nyeo-seot“.' },
  { ko: '마흔넷', rom: 'maheunnet', de: 'vierundvierzig (44)', hint: '마흔 (40) + 넷 (4).' },
  { ko: '마흔여덟', rom: 'maheunnyeodeol', de: 'achtundvierzig (48)', hint: '마흔 (40) + 여덟 (8). Auch hier kommt ein n dazu: „ma-heun-nyeo-deol“.' },
  { ko: '쉰하나', rom: 'swinhana', de: 'einundfünfzig (51)', hint: '쉰 (50) + 하나 (1).' },
  { ko: '쉰다섯', rom: 'swindaseot', de: 'fünfundfünfzig (55)', hint: '쉰 (50) + 다섯 (5).' },
  { ko: '예순둘', rom: 'yesundul', de: 'zweiundsechzig (62)', hint: '예순 (60) + 둘 (2).' },
  { ko: '예순일곱', rom: 'yesunnilgop', de: 'siebenundsechzig (67)', hint: '예순 (60) + 일곱 (7). Dazwischen hörst du ein zweites n: „ye-sun-nil-gop“.' },
  { ko: '일흔셋', rom: 'ilheunset', de: 'dreiundsiebzig (73)', hint: '일흔 (70) + 셋 (3).' },
  { ko: '여든여덟', rom: 'yeodeunnyeodeol', de: 'achtundachtzig (88)', hint: '여든 (80) + 여덟 (8) – beide fangen mit „yeo“ an.' },
  { ko: '아흔아홉', rom: 'aheunahop', de: 'neunundneunzig (99)', hint: '아흔 (90) + 아홉 (9) – danach kommt 백 (100).' },
]

/**
 * Sinokoreanische Zahlen (Geld, Datum, Minuten). „sino“ steht in der Übersetzung, damit 하나 und 일
 * in Spielen und Erklärungen unterscheidbar bleiben.
 */
export const SINO_WORDS: Word[] = [
  { ko: '일', rom: 'il', de: 'eins (1, sino)', hint: 'Steckt in 일월 (Januar), dem „Monat 1“.' },
  { ko: '이', rom: 'i', de: 'zwei (2, sino)', hint: 'Nur ein langes „i“ – wie zwei gleiche Striche nebeneinander.' },
  { ko: '삼', rom: 'sam', de: 'drei (3, sino)', hint: 'Kennst du aus 삼겹살: das Fleisch mit den drei Schichten.' },
  { ko: '사', rom: 'sa', de: 'vier (4, sino)', hint: 'Klingt wie das Wort für „Tod“ – darum steht in manchen Aufzügen F statt 4.' },
  { ko: '오', rom: 'o', de: 'fünf (5, sino)', hint: 'Ein rundes „o“ – fünf Finger formen ein O.' },
  { ko: '육', rom: 'yuk', de: 'sechs (6, sino)', hint: '„Yuk“. Im Monatsnamen Juni fällt das k weg: 유월.' },
  { ko: '칠', rom: 'chil', de: 'sieben (7, sino)', hint: '„Chil“ – am siebten Tag wird gechillt.' },
  { ko: '팔', rom: 'pal', de: 'acht (8, sino)', hint: 'Heißt auch „Arm“ – acht Arme hat der Krake.' },
  { ko: '구', rom: 'gu', de: 'neun (9, sino)', hint: 'Kurz und weich: „gu“.' },
  { ko: '십', rom: 'sip', de: 'zehn (10, sino)', hint: '„Sip“ – daraus baust du gleich alle Zahlen bis 99.' },
]

/** Sinokoreanisch weiterzählen: alle Zehner, dazu Beispiele mit jedem Einer. 백 heißt in beiden Systemen gleich. */
export const SINO_WORDS_2: Word[] = [
  { ko: '십일', rom: 'sibil', de: 'elf (11, sino)', hint: '십 (10) + 일 (1). Das ㅂ rutscht hinüber: „si-bil“.' },
  { ko: '십육', rom: 'simnyuk', de: 'sechzehn (16, sino)', hint: '십 (10) + 육 (6). Gesprochen ganz anders als geschrieben: „sim-nyuk“.' },
  { ko: '이십', rom: 'isip', de: 'zwanzig (20, sino)', hint: '이 (2) + 십 (10) – zwei Zehner.' },
  { ko: '이십오', rom: 'isibo', de: 'fünfundzwanzig (25, sino)', hint: '이십 (20) + 오 (5). Das ㅂ rutscht hinüber: „i-si-bo“.' },
  { ko: '삼십', rom: 'samsip', de: 'dreißig (30, sino)', hint: '삼 (3) + 십 (10) – drei Zehner.' },
  { ko: '삼십칠', rom: 'samsipchil', de: 'siebenunddreißig (37, sino)', hint: '삼십 (30) + 칠 (7).' },
  { ko: '사십', rom: 'sasip', de: 'vierzig (40, sino)', hint: '사 (4) + 십 (10).' },
  { ko: '사십팔', rom: 'sasippal', de: 'achtundvierzig (48, sino)', hint: '사십 (40) + 팔 (8).' },
  { ko: '오십', rom: 'osip', de: 'fünfzig (50, sino)', hint: '오 (5) + 십 (10).' },
  { ko: '육십', rom: 'yuksip', de: 'sechzig (60, sino)', hint: '육 (6) + 십 (10).' },
  { ko: '육십삼', rom: 'yuksipsam', de: 'dreiundsechzig (63, sino)', hint: '육십 (60) + 삼 (3).' },
  { ko: '칠십', rom: 'chilsip', de: 'siebzig (70, sino)', hint: '칠 (7) + 십 (10).' },
  { ko: '칠십사', rom: 'chilsipsa', de: 'vierundsiebzig (74, sino)', hint: '칠십 (70) + 사 (4).' },
  { ko: '팔십', rom: 'palsip', de: 'achtzig (80, sino)', hint: '팔 (8) + 십 (10).' },
  { ko: '팔십이', rom: 'palsibi', de: 'zweiundachtzig (82, sino)', hint: '팔십 (80) + 이 (2). Das ㅂ rutscht hinüber: „pal-si-bi“.' },
  { ko: '구십', rom: 'gusip', de: 'neunzig (90, sino)', hint: '구 (9) + 십 (10).' },
  { ko: '구십구', rom: 'gusipgu', de: 'neunundneunzig (99, sino)', hint: '구십 (90) + 구 (9) – neun, zehn, neun.' },
  ...TENS_WORDS.filter((w) => w.ko === '백'),
]

/** Café, Laden und unterwegs – das, was man in Seoul als Erstes braucht */
export const CAFE_WORDS: Word[] = [
  { ko: '카페', rom: 'kape', de: 'Café' },
  { ko: '아메리카노', rom: 'amerikano', de: 'Americano (Kaffee)', hint: 'Der Lieblingskaffee in Korea – am liebsten mit Eis: 아이스 아메리카노.' },
  { ko: '케이크', rom: 'keikeu', de: 'Kuchen / Torte', hint: 'Englische Wörter bekommen im Koreanischen oft ein ㅡ am Ende: cake → 케이크.' },
  { ko: '포장', rom: 'pojang', de: 'zum Mitnehmen' },
  { ko: '영수증', rom: 'yeongsujeung', de: 'Quittung' },
  { ko: '카드', rom: 'kadeu', de: 'Karte (zum Bezahlen)' },
  { ko: '얼마예요', rom: 'eolmayeyo', de: 'Wie viel kostet das?' },
  { ko: '이거 주세요', rom: 'igeo juseyo', de: 'Das hier, bitte', hint: '이거 = das hier, 주세요 = geben Sie mir bitte. Damit kommst du überall durch.' },
  { ko: '화장실', rom: 'hwajangsil', de: 'Toilette' },
  { ko: '편의점', rom: 'pyeonuijeom', de: 'Laden an der Ecke (Convenience Store)', hint: 'Der 편의점 hat rund um die Uhr offen – in Dramen isst man dort Ramyeon am Fenster.' },
  { ko: '지하철', rom: 'jihacheol', de: 'U-Bahn' },
  { ko: '택시', rom: 'taeksi', de: 'Taxi' },
  { ko: '핸드폰', rom: 'haendeupon', de: 'Handy', hint: 'Von „hand phone“ – so heißt das Handy in Korea.' },
]

/** Familie und Anrede – wer wen wie nennt */
export const FAMILY_WORDS: Word[] = [
  { ko: '가족', rom: 'gajok', de: 'Familie' },
  { ko: '할머니', rom: 'halmeoni', de: 'Oma' },
  { ko: '할아버지', rom: 'harabeoji', de: 'Opa' },
  { ko: '동생', rom: 'dongsaeng', de: 'jüngeres Geschwister', hint: 'Für jüngere Geschwister gibt es nur ein Wort – egal ob Bruder oder Schwester.' },
  { ko: '아들', rom: 'adeul', de: 'Sohn' },
  { ko: '딸', rom: 'ttal', de: 'Tochter', hint: 'Achtung: 딸 (Tochter) und 딸기 (Erdbeere) fangen gleich an.' },
  { ko: '남편', rom: 'nampyeon', de: 'Ehemann' },
  { ko: '아내', rom: 'anae', de: 'Ehefrau' },
  { ko: '여보', rom: 'yeobo', de: 'Schatz (unter Eheleuten)' },
  { ko: '자기야', rom: 'jagiya', de: 'Liebling (unter Verliebten)' },
  { ko: '남자친구', rom: 'namjachingu', de: 'fester Freund', hint: '남자 = Mann, 친구 = Freund. Kurz: 남친.' },
  { ko: '여자친구', rom: 'yeojachingu', de: 'feste Freundin', hint: '여자 = Frau, 친구 = Freund. Kurz: 여친.' },
  { ko: '친구', rom: 'chingu', de: 'Freund / Freundin (Kumpel)' },
]

/** Reisen und Wege */
export const TRAVEL_WORDS: Word[] = [
  { ko: '여행', rom: 'yeohaeng', de: 'Reise' },
  { ko: '공항', rom: 'gonghang', de: 'Flughafen', hint: 'Der Ort für große Abschiede – kaum ein Drama ohne Szene am 공항.' },
  { ko: '비행기', rom: 'bihaenggi', de: 'Flugzeug' },
  { ko: '여권', rom: 'yeogwon', de: 'Reisepass' },
  { ko: '호텔', rom: 'hotel', de: 'Hotel' },
  { ko: '기차', rom: 'gicha', de: 'Zug' },
  { ko: '역', rom: 'yeok', de: 'Bahnhof / Station', hint: 'Steht hinter dem Ortsnamen: 서울역 ist der Bahnhof Seoul.' },
  { ko: '버스', rom: 'beoseu', de: 'Bus' },
  { ko: '표', rom: 'pyo', de: 'Fahrkarte / Ticket' },
  { ko: '지도', rom: 'jido', de: 'Landkarte / Stadtplan' },
  { ko: '왼쪽', rom: 'oenjjok', de: 'links', hint: '쪽 heißt „Seite“ – 왼쪽 ist die linke Seite.' },
  { ko: '오른쪽', rom: 'oreunjjok', de: 'rechts', hint: '쪽 heißt „Seite“ – 오른쪽 ist die rechte Seite.' },
  { ko: '어디예요', rom: 'eodiyeyo', de: 'Wo ist das?', hint: '어디 kennst du aus 어디야? („Wo bist du?“) – mit 예요 wird es höflich.' },
]

/** Einkaufen, Kleidung und Farben */
export const SHOPPING_WORDS: Word[] = [
  { ko: '옷', rom: 'ot', de: 'Kleidung' },
  { ko: '치마', rom: 'chima', de: 'Rock' },
  { ko: '바지', rom: 'baji', de: 'Hose' },
  { ko: '신발', rom: 'sinbal', de: 'Schuhe' },
  { ko: '모자', rom: 'moja', de: 'Hut / Mütze' },
  { ko: '가방', rom: 'gabang', de: 'Tasche' },
  { ko: '시장', rom: 'sijang', de: 'Markt' },
  { ko: '돈', rom: 'don', de: 'Geld' },
  { ko: '비싸요', rom: 'bissayo', de: 'Das ist teuer', hint: '비싸요 und 싸요 unterscheiden sich nur durch das 비 vorne.' },
  { ko: '싸요', rom: 'ssayo', de: 'Das ist billig', hint: 'Kurz und günstig: 싸요. Mit 비 davor wird es teuer.' },
  { ko: '빨간색', rom: 'ppalgansaek', de: 'Rot', hint: '색 heißt „Farbe“ – es steckt in allen Farbnamen.' },
  { ko: '파란색', rom: 'paransaek', de: 'Blau' },
  { ko: '하얀색', rom: 'hayansaek', de: 'Weiß' },
]

/** Wetter, Natur und Jahreszeiten (ohne 눈: Das Wort gehört als „Schnee“ zum Weihnachtsspecial) */
export const WEATHER_WORDS: Word[] = [
  { ko: '날씨', rom: 'nalssi', de: 'Wetter' },
  { ko: '비', rom: 'bi', de: 'Regen', hint: 'Regen „kommt“ im Koreanischen: 비가 와요 heißt „Es regnet“.' },
  { ko: '바람', rom: 'baram', de: 'Wind' },
  { ko: '하늘', rom: 'haneul', de: 'Himmel' },
  { ko: '해', rom: 'hae', de: 'Sonne' },
  { ko: '바다', rom: 'bada', de: 'Meer' },
  { ko: '산', rom: 'san', de: 'Berg', hint: 'Steckt in vielen Bergnamen: 남산 ist der Berg mit dem Seoul Tower.' },
  { ko: '꽃', rom: 'kkot', de: 'Blume' },
  { ko: '나무', rom: 'namu', de: 'Baum' },
  { ko: '봄', rom: 'bom', de: 'Frühling' },
  { ko: '여름', rom: 'yeoreum', de: 'Sommer' },
  { ko: '가을', rom: 'gaeul', de: 'Herbst' },
  { ko: '겨울', rom: 'gyeoul', de: 'Winter' },
  { ko: '더워요', rom: 'deowoyo', de: 'Es ist heiß' },
  { ko: '추워요', rom: 'chuwoyo', de: 'Es ist kalt' },
]

/** Zuhause und Tagesablauf */
export const HOME_WORDS: Word[] = [
  { ko: '집', rom: 'jip', de: 'Haus / Zuhause' },
  { ko: '방', rom: 'bang', de: 'Zimmer' },
  { ko: '문', rom: 'mun', de: 'Tür' },
  { ko: '침대', rom: 'chimdae', de: 'Bett' },
  { ko: '부엌', rom: 'bueok', de: 'Küche', hint: 'Das ㅋ am Ende klingt nur wie ein kurzes k.' },
  { ko: '창문', rom: 'changmun', de: 'Fenster', hint: 'Darin steckt 문 (Tür).' },
  { ko: '아침', rom: 'achim', de: 'Morgen / Frühstück', hint: 'Ein Wort für beides: die Tageszeit und das Essen.' },
  { ko: '저녁', rom: 'jeonyeok', de: 'Abend / Abendessen', hint: 'Wie bei 아침: die Tageszeit und das Essen.' },
  { ko: '일어나요', rom: 'ireonayo', de: 'Ich stehe auf' },
  { ko: '일해요', rom: 'ilhaeyo', de: 'Ich arbeite' },
  { ko: '요리해요', rom: 'yorihaeyo', de: 'Ich koche', hint: '요리 = Kochen, 해요 = ich mache. So entstehen viele Verben.' },
  { ko: '청소해요', rom: 'cheongsohaeyo', de: 'Ich putze', hint: '청소 = Putzen, 해요 = ich mache.' },
  { ko: '쉬어요', rom: 'swieoyo', de: 'Ich ruhe mich aus' },
]

/** Winter zu zweit: warm anziehen, Straßenessen und Dates im Schnee (Season „Winterliebe“, bleibt das ganze Jahr) */
export const WINTER_WORDS: Word[] = [
  { ko: '첫눈', rom: 'cheonnun', de: 'der erste Schnee', hint: '첫 (erster) + 눈 (Schnee) – wie in 첫사랑, der ersten Liebe. Gesprochen „cheon-nun“.' },
  { ko: '눈싸움', rom: 'nunssaum', de: 'Schneeballschlacht', hint: '눈 (Schnee) + 싸움 (Kampf).' },
  { ko: '목도리', rom: 'mokdori', de: 'Schal', hint: '목 heißt „Hals“ – der Schal wickelt sich darum. In Dramen legt man ihn gern jemand anderem um.' },
  { ko: '장갑', rom: 'janggap', de: 'Handschuhe' },
  { ko: '코트', rom: 'koteu', de: 'Mantel', hint: 'Vom englischen „coat“, mit ㅡ am Ende.' },
  { ko: '패딩', rom: 'paeding', de: 'Daunenjacke', hint: 'Von „padding“ (Polster). Die knielangen Modelle sieht man im Winter überall in Seoul.' },
  { ko: '붕어빵', rom: 'bungeoppang', de: 'Fischgebäck mit süßer Füllung', hint: '붕어 ist ein Karpfen, 빵 heißt Brot. Fisch steckt nicht drin, nur die Form ist so – gefüllt ist es mit süßen Bohnen.' },
  { ko: '호떡', rom: 'hotteok', de: 'gefüllter süßer Pfannkuchen', hint: 'Innen flüssiger Zucker mit Zimt und Nüssen – Vorsicht, heiß!' },
  { ko: '군고구마', rom: 'gungoguma', de: 'geröstete Süßkartoffel', hint: '고구마 ist die Süßkartoffel, 군 heißt „geröstet“.' },
  { ko: '핫초코', rom: 'hatchoko', de: 'heiße Schokolade', hint: 'Kurz für „hot chocolate“.' },
  { ko: '손', rom: 'son', de: 'Hand' },
  { ko: '얼음', rom: 'eoreum', de: 'Eis (gefrorenes Wasser)', hint: 'Das ㄹ rutscht zur nächsten Silbe: „eo-reum“. Speiseeis heißt anders: 아이스크림.' },
  { ko: '스키', rom: 'seuki', de: 'Ski' },
  { ko: '감기', rom: 'gamgi', de: 'Erkältung' },
  { ko: '데이트', rom: 'deiteu', de: 'Date' },
  { ko: '따뜻해요', rom: 'ttatteuthaeyo', de: 'Es ist warm', hint: 'Das Gegenteil von 추워요 (Es ist kalt).' },
]

/** Weihnachten und Jahresende – in Korea vor allem ein Fest für Paare und Freunde */
export const CHRISTMAS_WORDS: Word[] = [
  { ko: '메리 크리스마스', rom: 'meri keuriseumaseu', de: 'Frohe Weihnachten!', hint: 'Einfach das englische „Merry Christmas“ – so wünscht man sich in Korea frohe Weihnachten.' },
  { ko: '크리스마스', rom: 'keuriseumaseu', de: 'Weihnachten', hint: 'Fünf Silben für ein Wort: Wo das Englische Konsonanten aneinanderreiht, schiebt Koreanisch ein ㅡ dazwischen.' },
  { ko: '크리스마스 이브', rom: 'keuriseumaseu ibeu', de: 'Heiligabend', hint: 'Christmas Eve – der Abend für Verabredungen, nicht für die Bescherung mit der Familie.' },
  { ko: '산타 할아버지', rom: 'santa harabeoji', de: 'der Weihnachtsmann', hint: 'Wörtlich „Opa Santa“ – 할아버지 kennst du schon als Opa.' },
  { ko: '선물', rom: 'seonmul', de: 'Geschenk' },
  { ko: '트리', rom: 'teuri', de: 'Weihnachtsbaum', hint: 'Vom englischen „tree“. Gemeint ist immer der geschmückte Baum.' },
  { ko: '눈', rom: 'nun', de: 'Schnee', hint: 'Achtung: 눈 heißt auch „Auge“. Was gemeint ist, verrät der Satz – 눈이 와요 heißt „Es schneit“.' },
  { ko: '눈사람', rom: 'nunsaram', de: 'Schneemann', hint: '눈 (Schnee) + 사람 (Mensch) – ein Schneemensch.' },
  { ko: '화이트 크리스마스', rom: 'hwaiteu keuriseumaseu', de: 'weiße Weihnachten' },
  { ko: '루돌프', rom: 'rudolpeu', de: 'Rudolph, das Rentier', hint: 'Aus dem Lied „루돌프 사슴코“ – Rudolph mit der roten Nase kennt in Korea jedes Kind.' },
  { ko: '캐럴', rom: 'kaereol', de: 'Weihnachtslied' },
  { ko: '촛불', rom: 'chotbul', de: 'Kerze (Kerzenlicht)' },
  { ko: '양말', rom: 'yangmal', de: 'Socke / Strumpf' },
  { ko: '겨울', rom: 'gyeoul', de: 'Winter' },
  { ko: '커플', rom: 'keopeul', de: 'Paar (Verliebte)', hint: 'Weihnachten ist in Korea ein Fest für Verliebte – wie bei uns Valentinstag.' },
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
  카페: '🏠', 아메리카노: '🧊', 케이크: '🍰', 포장: '🥡', 영수증: '🧾', 카드: '💳', 얼마예요: '💰', '이거 주세요': '👉', 화장실: '🚻',
  편의점: '🏪', 지하철: '🚇', 택시: '🚕', 핸드폰: '📱',
  가족: '👨‍👩‍👧', 할머니: '👵', 할아버지: '👴', 동생: '🧒', 아들: '👦', 딸: '👧', 남편: '🤵', 아내: '👰', 여보: '💑', 자기야: '😘',
  남자친구: '🙋‍♂️', 여자친구: '🙋‍♀️', 친구: '🧑‍🤝‍🧑',
  여행: '🧳', 공항: '🛫', 비행기: '✈️', 여권: '🛂', 호텔: '🏨', 기차: '🚆', 역: '🚉', 버스: '🚌', 표: '🎫', 지도: '🗺️', 왼쪽: '⬅️', 오른쪽: '➡️', 어디예요: '📍',
  옷: '👚', 치마: '👗', 바지: '👖', 신발: '👟', 모자: '👒', 가방: '👜', 시장: '🛍️', 돈: '💵', 비싸요: '💸', 싸요: '🏷️', 빨간색: '🔴', 파란색: '🔵', 하얀색: '⚪',
  날씨: '🌤️', 비: '🌧️', 바람: '💨', 하늘: '☁️', 해: '☀️', 바다: '🌊', 산: '⛰️', 꽃: '🌼', 나무: '🌳', 봄: '🌸', 여름: '🏖️', 가을: '🍂', 더워요: '🥵', 추워요: '🥶',
  집: '🏡', 방: '🛋️', 문: '🚪', 침대: '🛏️', 부엌: '🍳', 창문: '🪟', 아침: '🌅', 저녁: '🌆', 일어나요: '⏰', 일해요: '💼', 요리해요: '🧑‍🍳', 청소해요: '🧹', 쉬어요: '😌',
  첫눈: '🌨️', 눈싸움: '☃️', 목도리: '🧣', 장갑: '🧤', 코트: '🧥', 패딩: '🪶', 붕어빵: '🐟', 호떡: '🥞', 군고구마: '🍠', 핫초코: '🍫', 손: '🤚', 얼음: '🧊', 스키: '⛷️', 감기: '🤧', 데이트: '🌹', 따뜻해요: '♨️',
  '메리 크리스마스': '🎄', 크리스마스: '🎅', '크리스마스 이브': '🌙', '산타 할아버지': '🎅', 선물: '🎁', 트리: '🎄', 눈: '❄️', 눈사람: '⛄',
  '화이트 크리스마스': '🌨️', 루돌프: '🦌', 캐럴: '🎶', 촛불: '🕯️', 양말: '🧦', 겨울: '🧣', 커플: '💑',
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

/** Unterwegs und beim Einkaufen: höchstens drei Wörter, höflich */
export const OUTING_SENTENCES: Sentence[] = [
  S('Wo ist der Flughafen?', ['공항이', 'der Flughafen'], ['어디예요?', 'wo ist?']),
  S('Ich fahre mit dem Bus.', ['버스로', 'mit dem Bus'], ['가요', 'fahre ich']),
  S('Der Zug kommt!', ['기차가', 'der Zug'], ['와요!', 'kommt']),
  S('Ich suche meinen Reisepass.', ['여권을', 'den Reisepass'], ['찾아요', 'suche ich']),
  S('Gehen Sie nach rechts.', ['오른쪽으로', 'nach rechts'], ['가세요', 'gehen Sie']),
  S('Ich gehe auf den Markt.', ['시장에', 'auf den Markt'], ['가요', 'gehe ich']),
  S('Ich habe kein Geld.', ['돈이', 'Geld'], ['없어요', 'ist nicht da']),
  S('Die Schuhe sind hübsch.', ['신발이', 'die Schuhe'], ['예뻐요', 'sind hübsch']),
  S('Das Hotel ist links.', ['호텔은', 'das Hotel'], ['왼쪽에', 'auf der linken Seite'], ['있어요', 'ist']),
  S('Ein Ticket, bitte.', ['표', 'Ticket'], ['하나', 'eins'], ['주세요', 'geben Sie mir bitte']),
  S('Diese Tasche ist teuer.', ['이', 'diese'], ['가방은', 'Tasche'], ['비싸요', 'ist teuer']),
  S('Ich kaufe einen blauen Rock.', ['파란색', 'blau'], ['치마를', 'den Rock'], ['사요', 'kaufe ich']),
]

/** Wetter und Zuhause: höchstens drei Wörter, höflich */
export const HOME_SENTENCES: Sentence[] = [
  S('Es regnet.', ['비가', 'Regen'], ['와요', 'kommt']),
  S('Der Wind weht.', ['바람이', 'der Wind'], ['불어요', 'weht']),
  S('Das Meer ist schön.', ['바다가', 'das Meer'], ['예뻐요', 'ist schön']),
  S('Der Frühling ist warm.', ['봄은', 'der Frühling'], ['따뜻해요', 'ist warm']),
  S('Ich putze das Zimmer.', ['방을', 'das Zimmer'], ['청소해요', 'putze ich']),
  S('Ich koche in der Küche.', ['부엌에서', 'in der Küche'], ['요리해요', 'koche ich']),
  S('Heute ist das Wetter schön.', ['오늘', 'heute'], ['날씨가', 'das Wetter'], ['좋아요', 'ist gut']),
  S('Der Sommer ist zu heiß.', ['여름은', 'der Sommer'], ['너무', 'zu'], ['더워요', 'ist heiß']),
  S('Ich mag den Herbst.', ['저는', 'ich (höflich)'], ['가을을', 'den Herbst'], ['좋아해요', 'mag']),
  S('Ich bin zu Hause.', ['저는', 'ich (höflich)'], ['집에', 'zu Hause'], ['있어요', 'bin']),
  S('Bitte machen Sie das Fenster auf.', ['창문을', 'das Fenster'], ['열어', 'öffnen'], ['주세요', 'bitte (tun Sie das für mich)']),
  S('Ich stehe morgens früh auf.', ['아침에', 'morgens'], ['일찍', 'früh'], ['일어나요', 'stehe ich auf']),
]

/** Winter zu zweit: höchstens drei Wörter, höflich */
export const WINTER_SENTENCES: Sentence[] = [
  S('Der erste Schnee fällt!', ['첫눈이', 'der erste Schnee'], ['와요!', 'kommt']),
  S('Ich mag den Winter.', ['겨울이', 'der Winter'], ['좋아요', 'ist gut (gefällt mir)']),
  S('Meine Hände sind kalt.', ['손이', 'die Hände'], ['차가워요', 'sind kalt']),
  S('Ich habe keine Handschuhe.', ['장갑이', 'Handschuhe'], ['없어요', 'sind nicht da']),
  S('Nehmen Sie meine Hand.', ['제', 'meine'], ['손을', 'Hand'], ['잡으세요', 'nehmen Sie']),
  S('Der Schal ist warm.', ['목도리가', 'der Schal'], ['따뜻해요', 'ist warm']),
  S('Ziehen Sie den Mantel an.', ['코트를', 'den Mantel'], ['입으세요', 'ziehen Sie an']),
  S('Einen Hotteok, bitte.', ['호떡', 'Hotteok (süßer Pfannkuchen)'], ['하나', 'eins'], ['주세요', 'geben Sie mir bitte']),
  S('Das Fischgebäck ist lecker.', ['붕어빵이', 'das Fischgebäck'], ['맛있어요', 'ist lecker']),
  S('Ich trinke heiße Schokolade.', ['핫초코를', 'heiße Schokolade'], ['마셔요', 'trinke ich']),
  S('Ich fahre Ski.', ['스키를', 'Ski'], ['타요', 'fahre ich']),
  S('Ich bin erkältet.', ['감기에', 'eine Erkältung'], ['걸렸어요', 'habe ich bekommen']),
  S('Heute ist es viel zu kalt.', ['오늘은', 'heute'], ['너무', 'viel zu'], ['추워요', 'ist kalt']),
  S('Wollen wir auf ein Date gehen?', ['우리', 'wir'], ['데이트할까요?', 'wollen wir ein Date haben?']),
]

/** Weihnachts- und Neujahrsgrüße: kurze Sätze für die Festtage. Wortstellung möglichst eindeutig. */
export const CHRISTMAS_SENTENCES: Sentence[] = [
  S('Frohe Weihnachten!', ['메리', 'frohe (merry)'], ['크리스마스!', 'Weihnachten']),
  S('Es schneit!', ['눈이', 'Schnee'], ['와요!', 'kommt']),
  S('Draußen ist es kalt.', ['밖이', 'draußen'], ['추워요', 'ist kalt']),
  S('Ich habe ein Geschenk vorbereitet.', ['선물', 'Geschenk'], ['준비했어', 'habe vorbereitet']),
  S('Das ist dein Geschenk.', ['이거', 'das hier'], ['네', 'dein'], ['선물이야', 'ist das Geschenk']),
  S('Lass uns zusammen Kuchen essen.', ['같이', 'zusammen'], ['케이크', 'Kuchen'], ['먹자', 'essen wir']),
  S('Der Weihnachtsbaum ist wirklich hübsch.', ['트리가', 'der Weihnachtsbaum'], ['정말', 'wirklich'], ['예뻐', 'hübsch']),
  S('Der Weihnachtsmann kommt!', ['산타', 'Santa'], ['할아버지가', 'Opa (der Weihnachtsmann)'], ['오신다!', 'kommt']),
  S('Weihnachten verbringe ich mit dir.', ['크리스마스는', 'Weihnachten'], ['너랑', 'mit dir'], ['보낼래', 'will ich verbringen']),
  S('Lass uns an Heiligabend treffen.', ['크리스마스', 'Weihnachts-'], ['이브에', 'am Abend davor'], ['만나자', 'treffen wir uns']),
  S('Ich mag Weihnachtslieder.', ['나는', 'ich'], ['캐럴을', 'Weihnachtslieder'], ['좋아해', 'mag']),
  S('Lass uns einen Schneemann bauen!', ['눈사람', 'Schneemann'], ['만들자!', 'bauen wir']),
  S('Zünde die Kerze an.', ['촛불을', 'die Kerze'], ['켜', 'zünde an']),
  S('Ich habe Socken geschenkt bekommen.', ['양말을', 'Socken'], ['선물로', 'als Geschenk'], ['받았어', 'habe ich bekommen']),
  S('Frohes neues Jahr!', ['새해', 'neues Jahr'], ['복', 'Glück'], ['많이', 'viel'], ['받으세요!', 'empfangen Sie']),
  S('Was wünschst du dir zu Weihnachten?', ['크리스마스', 'Weihnachten'], ['선물로', 'als Geschenk'], ['뭐', 'was'], ['받고', 'bekommen'], ['싶어?', 'möchtest du']),
]

// ---------- Dialoge ----------

export interface Dialog {
  /** Was gesagt wird */
  a: { ko: string; de: string }
  /** Die passende Antwort */
  b: { ko: string; de: string }
}

const D = (aKo: string, aDe: string, bKo: string, bDe: string): Dialog => ({ a: { ko: aKo, de: aDe }, b: { ko: bKo, de: bDe } })

/** Kurze Wechsel aus dem Drama-Alltag. Jede Antwort passt nur zu ihrer Frage. */
export const DIALOGS: Dialog[] = [
  D('안녕하세요!', 'Guten Tag!', '네, 안녕하세요!', 'Ja, guten Tag!'),
  D('이름이 뭐예요?', 'Wie heißt du? (höflich)', '제 이름은 지수예요.', 'Ich heiße Jisu.'),
  D('감사합니다.', 'Vielen Dank.', '아니에요.', 'Keine Ursache.'),
  D('미안해.', 'Es tut mir leid.', '괜찮아, 신경 쓰지 마.', 'Schon gut, mach dir keinen Kopf.'),
  D('밥 먹었어?', 'Hast du schon gegessen?', '아직, 같이 먹을래?', 'Noch nicht – essen wir zusammen?'),
  D('어디야?', 'Wo bist du?', '지금 집이야.', 'Ich bin gerade zu Hause.'),
  D('사랑해.', 'Ich liebe dich.', '나도 사랑해.', 'Ich dich auch.'),
  D('커피 마실래?', 'Willst du einen Kaffee?', '좋아, 아이스 아메리카노!', 'Gern, einen Iced Americano!'),
  D('얼마예요?', 'Wie viel kostet das?', '오천 원이에요.', '5.000 Won.'),
  D('잘 자!', 'Schlaf gut!', '너도 잘 자!', 'Du auch!'),
  D('생일 축하해!', 'Alles Gute zum Geburtstag!', '와, 고마워!', 'Oh, danke!'),
  D('왜 전화 안 받았어?', 'Warum bist du nicht rangegangen?', '미안, 회의 중이었어.', 'Sorry, ich war in einer Besprechung.'),
  D('내일 시간 있어?', 'Hast du morgen Zeit?', '응, 내일 만나자!', 'Ja, lass uns morgen treffen!'),
  D('여보세요?', 'Hallo? (am Telefon)', '여보세요, 나야.', 'Hallo, ich bin’s.'),
  D('화이팅!', 'Du schaffst das!', '힘낼게!', 'Ich geb mein Bestes!'),
]

/** Alltag: unterwegs, einkaufen, Wetter und zu Hause. Jede Antwort passt nur zu ihrer Frage. */
export const DAILY_DIALOGS: Dialog[] = [
  D('여권 좀 보여 주세요.', 'Zeigen Sie mir bitte Ihren Reisepass.', '네, 여기 있어요.', 'Ja, hier bitte.'),
  D('호텔이 어디예요?', 'Wo ist das Hotel?', '저기 왼쪽에 있어요.', 'Dort drüben links.'),
  D('어디로 여행 가요?', 'Wohin verreisen Sie?', '바다로 가요.', 'Ans Meer.'),
  D('몇 살이에요?', 'Wie alt sind Sie?', '스무 살이에요.', 'Ich bin zwanzig.'),
  D('지금 몇 시예요?', 'Wie spät ist es?', '열한 시예요.', 'Es ist elf Uhr.'),
  D('이 신발 비싸요?', 'Sind diese Schuhe teuer?', '아니요, 아주 싸요.', 'Nein, sie sind sehr billig.'),
  D('오늘 날씨 어때요?', 'Wie ist das Wetter heute?', '비가 와요.', 'Es regnet.'),
  D('어느 계절을 좋아해요?', 'Welche Jahreszeit mögen Sie?', '저는 봄을 좋아해요.', 'Ich mag den Frühling.'),
  D('아침에 몇 시에 일어나요?', 'Um wie viel Uhr stehen Sie morgens auf?', '일곱 시에 일어나요.', 'Ich stehe um sieben Uhr auf.'),
  D('지금 뭐 해요?', 'Was machen Sie gerade?', '방을 청소해요.', 'Ich putze das Zimmer.'),
  D('저녁 먹었어요?', 'Haben Sie schon zu Abend gegessen?', '아니요, 지금 요리해요.', 'Nein, ich koche gerade.'),
  D('창문 닫을까요?', 'Soll ich das Fenster schließen?', '네, 바람이 너무 세요.', 'Ja, der Wind ist zu stark.'),
]

/** Gespräche an kalten Tagen. Jede Antwort passt nur zu ihrer Frage. */
export const WINTER_DIALOGS: Dialog[] = [
  D('첫눈이 와요! 봤어요?', 'Der erste Schnee fällt! Haben Sie es gesehen?', '네, 창밖을 보고 있어요.', 'Ja, ich schaue gerade aus dem Fenster.'),
  D('손이 너무 차가워요.', 'Meine Hände sind so kalt.', '제 장갑을 끼세요.', 'Ziehen Sie meine Handschuhe an.'),
  D('뭐 마실래요?', 'Was möchten Sie trinken?', '따뜻한 핫초코요.', 'Eine heiße Schokolade.'),
  D('감기 걸렸어요?', 'Sind Sie erkältet?', '네, 목이 아파요.', 'Ja, mir tut der Hals weh.'),
  D('붕어빵 얼마예요?', 'Was kostet das Fischgebäck?', '세 개에 이천 원이에요.', 'Drei Stück kosten 2.000 Won.'),
  D('스키 탈 수 있어요?', 'Können Sie Ski fahren?', '아니요, 한 번도 안 타 봤어요.', 'Nein, das habe ich noch nie gemacht.'),
  D('이 목도리 누가 줬어요?', 'Wer hat Ihnen diesen Schal geschenkt?', '남자친구가 줬어요.', 'Den hat mir mein Freund geschenkt.'),
  D('왜 이렇게 늦었어요?', 'Warum kommen Sie so spät?', '미안해요, 눈 때문에 길이 막혔어요.', 'Tut mir leid, wegen des Schnees war Stau.'),
  D('우리 어디에서 만날까요?', 'Wo wollen wir uns treffen?', '서울역 앞에서 만나요.', 'Treffen wir uns vor dem Bahnhof Seoul.'),
  D('눈싸움 할래요?', 'Lust auf eine Schneeballschlacht?', '좋아요, 진 사람이 커피 사기!', 'Gern, wer verliert, zahlt den Kaffee!'),
  D('오늘 데이트 어땠어요?', 'Wie war das Date heute?', '정말 행복했어요.', 'Ich war richtig glücklich.'),
]

/** Gespräche in der Weihnachtszeit. Jede Antwort passt nur zu ihrer Frage. */
export const CHRISTMAS_DIALOGS: Dialog[] = [
  D('메리 크리스마스!', 'Frohe Weihnachten!', '너도 메리 크리스마스!', 'Dir auch frohe Weihnachten!'),
  D('이거 크리스마스 선물이야.', 'Das ist dein Weihnachtsgeschenk.', '와, 정말 고마워!', 'Wow, vielen Dank!'),
  D('밖에 눈 와!', 'Draußen schneit es!', '진짜? 눈사람 만들자!', 'Echt? Lass uns einen Schneemann bauen!'),
  D('크리스마스 이브에 시간 있어?', 'Hast du an Heiligabend Zeit?', '응, 우리 데이트하자!', 'Ja, lass uns ausgehen!'),
  D('크리스마스에 뭐 해?', 'Was machst du an Weihnachten?', '가족이랑 집에서 쉴 거야.', 'Ich ruhe mich mit der Familie zu Hause aus.'),
  D('크리스마스 선물로 뭐 받고 싶어?', 'Was wünschst du dir zu Weihnachten?', '따뜻한 목도리!', 'Einen warmen Schal!'),
  D('트리 같이 꾸밀래?', 'Wollen wir zusammen den Baum schmücken?', '좋아, 별은 내가 달게!', 'Gern, den Stern hänge ich auf!'),
  D('산타 할아버지 진짜 있어?', 'Gibt es den Weihnachtsmann wirklich?', '그럼, 착한 아이한테만 와.', 'Klar, aber er kommt nur zu braven Kindern.'),
  D('케이크 먹을래?', 'Willst du Kuchen?', '응, 딸기 케이크 좋아!', 'Ja, ich mag Erdbeerkuchen!'),
  D('새해 복 많이 받으세요!', 'Frohes neues Jahr! (höflich)', '네, 새해 복 많이 받으세요!', 'Ja, Ihnen auch ein frohes neues Jahr!'),
]

// ---------- Hören: ähnliche Laute ----------

export interface Contrast {
  /** Silben, die man leicht verwechselt */
  syllables: string[]
  /** Zu jeder Silbe: wie sie klingt */
  notes: string[]
  hint: string
}

/** Laute, die für deutsche Ohren fast gleich klingen – zum gezielten Hinhören */
export const CONTRASTS: Contrast[] = [
  { syllables: ['가', '카', '까'], notes: ['ga – weich', 'ka – mit Hauch', 'kka – hart, ohne Hauch'], hint: 'Halte die Hand vor den Mund: Nur bei 카 spürst du einen Luftstoß. 까 ist kurz und angespannt.' },
  { syllables: ['다', '타', '따'], notes: ['da – weich', 'ta – mit Hauch', 'tta – hart, ohne Hauch'], hint: 'Wie bei ㄱ/ㅋ/ㄲ: weich, behaucht, angespannt.' },
  { syllables: ['바', '파', '빠'], notes: ['ba – weich', 'pa – mit Hauch', 'ppa – hart (wie in 오빠)'], hint: '빠 kennst du aus 오빠 – kurz und knackig, ganz ohne Hauch.' },
  { syllables: ['자', '차', '짜'], notes: ['ja – weiches dsch', 'cha – tsch mit Hauch', 'jja – hartes tz (wie in 진짜)'], hint: '짜 klingt wie in 진짜 – ein kurzes, hartes „tz“.' },
  { syllables: ['사', '싸'], notes: ['sa – weiches s', 'ssa – scharfes s'], hint: '싸 ist gespannter und schärfer, fast gezischt.' },
  { syllables: ['어', '오'], notes: ['eo – offen wie in „Post“', 'o – geschlossen wie in „Ofen“'], hint: 'Bei 어 bleibt der Mund offen, bei 오 werden die Lippen rund.' },
  { syllables: ['우', '으'], notes: ['u – Lippen rund', 'eu – Lippen breit'], hint: 'Bei 으 lächelst du – die Lippen bleiben breit statt rund.' },
  { syllables: ['아', '어'], notes: ['a – wie in „Mama“', 'eo – offenes o'], hint: '아 ist hell, 어 klingt dunkler, irgendwo zwischen a und o.' },
  { syllables: ['여', '요'], notes: ['yeo – jo mit offenem o', 'yo – jo mit rundem o'], hint: 'Wie 어/오, nur mit j davor.' },
]
