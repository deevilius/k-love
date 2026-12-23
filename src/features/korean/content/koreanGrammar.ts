/**
 * Grammatik-Bausteine: Regeln, Übungssätze und das Satz-Labor.
 * Nur Daten – die Logik steht in hangul.ts.
 *
 * Schreibweise: Ein senkrechter Strich trennt Wort und Endung („커피|를“). Genau diese Endungen hängt man in der Übung selbst an.
 */

export interface GrammarToken {
  /** Fertiges Wort, wie es im Satz steht */
  ko: string
  de: string
  /** Wort ohne Endung – nur bei Wörtern, an die man eine Endung anhängt */
  stem?: string
  end?: string
}

export interface GrammarSentence {
  ko: string
  de: string
  tokens: GrammarToken[]
}

/** Übungssatz mit den falschen Endungen, die zur Wahl stehen */
export interface GrammarItem extends GrammarSentence {
  wrong: string[]
}

/** Regelkarte (Lernkarten und Einführung) */
export interface GrammarRule {
  form: string
  de: string
  hint: string
  /** Beispielsatz – wird vorgelesen */
  example: GrammarSentence
}

/** Eine Einstellung im Satz-Labor: erste Auswahl (Wort) × zweite Auswahl (Satzteil) */
export interface LabVariant {
  a: string
  b: string
  sentence: GrammarSentence
}

export interface GrammarTopic {
  id: string
  rules: GrammarRule[]
  items: GrammarItem[]
  lab: LabVariant[]
}

/** Endungen in Paaren: [nach Konsonant, nach Vokal] */
export const ENDING_PAIRS: [string, string][] = [
  ['이에요', '예요'],
  ['은', '는'],
  ['이', '가'],
  ['을', '를'],
]

/** Wofür eine Endung steht – für Begründungen („에서 zeigt, …“) */
export const ENDING_ROLE: Record<string, string> = {
  이에요: 'heißt „ist“',
  예요: 'heißt „ist“',
  있어요: 'heißt „ist da“ oder „habe ich“, nicht „ist etwas“',
  은: 'zeigt, worüber du redest',
  는: 'zeigt, worüber du redest',
  이: 'zeigt, wer oder was etwas tut oder da ist',
  가: 'zeigt, wer oder was etwas tut oder da ist',
  을: 'zeigt, womit du etwas tust',
  를: 'zeigt, womit du etwas tust',
  에: 'zeigt, wo etwas ist oder wohin es geht',
  에서: 'zeigt, wo du etwas tust',
}

type Pair = [string, string]

const S = (de: string, ...pairs: Pair[]): GrammarSentence => {
  const tokens = pairs.map(([w, d]): GrammarToken => {
    const [stem, end] = w.split('|')
    return end === undefined ? { ko: w, de: d } : { ko: stem + end, de: d, stem, end }
  })
  return { ko: tokens.map((t) => t.ko).join(' '), de, tokens }
}

/** Übungssatz: falsche Endungen (mit Leerzeichen getrennt), Übersetzung, Wörter */
const G = (wrong: string, de: string, ...pairs: Pair[]): GrammarItem => ({ ...S(de, ...pairs), wrong: wrong.split(' ') })
const V = (a: string, b: string, de: string, ...pairs: Pair[]): LabVariant => ({ a, b, sentence: S(de, ...pairs) })

export const GRAMMAR_TOPICS: GrammarTopic[] = [
  {
    id: 'gram-ist',
    rules: [
      {
        form: '이에요',
        de: 'ist / bin / sind – nach einem Konsonanten',
        hint: 'Endet das Wort unten auf einen Schlusskonsonanten, hängst du 이에요 an.',
        example: S('Das ist Wasser.', ['물|이에요', 'Wasser ist es']),
      },
      {
        form: '예요',
        de: 'ist / bin / sind – nach einem Vokal',
        hint: 'Endet das Wort auf einen Vokal, reicht das kürzere 예요.',
        example: S('Das ist Kaffee.', ['커피|예요', 'Kaffee ist es']),
      },
    ],
    items: [
      G('예요 있어요', 'Das ist Wasser.', ['물|이에요', 'Wasser ist es']),
      G('이에요 있어요', 'Das ist Kaffee.', ['커피|예요', 'Kaffee ist es']),
      G('예요 있어요', 'Das hier ist ein Geschenk.', ['이거', 'das hier'], ['선물|이에요', 'ist ein Geschenk']),
      G('이에요 있어요', 'Das hier ist Kuchen.', ['이거', 'das hier'], ['케이크|예요', 'ist Kuchen']),
      G('예요 있어요', 'Das hier ist ein Geheimnis.', ['이거', 'das hier'], ['비밀|이에요', 'ist ein Geheimnis']),
      G('예요 있어요', 'Hier ist der Markt.', ['여기가', 'hier'], ['시장|이에요', 'ist der Markt']),
      G('이에요 있어요', 'Hier ist das Café.', ['여기가', 'hier'], ['카페|예요', 'ist das Café']),
      G('예요 있어요', 'Das ist meine Tasche.', ['제', 'meine'], ['가방|이에요', 'Tasche ist es']),
      G('이에요 있어요', 'Das ist ein Freund von mir.', ['제', 'mein'], ['친구|예요', 'Freund ist es']),
      G('예요 있어요', 'Das ist mein Mann.', ['우리', 'mein (wörtlich: unser)'], ['남편|이에요', 'Ehemann ist es']),
      G('이에요 있어요', 'Das ist meine feste Freundin.', ['제', 'meine'], ['여자친구|예요', 'feste Freundin ist es']),
      G('이에요 있어요', 'Das ist meine Mama.', ['우리', 'meine (wörtlich: unsere)'], ['엄마|예요', 'Mama ist es']),
    ],
    lab: [
      V('물', 'das hier', 'Das hier ist Wasser.', ['이거', 'das hier'], ['물|이에요', 'ist Wasser']),
      V('커피', 'das hier', 'Das hier ist Kaffee.', ['이거', 'das hier'], ['커피|예요', 'ist Kaffee']),
      V('선물', 'das hier', 'Das hier ist ein Geschenk.', ['이거', 'das hier'], ['선물|이에요', 'ist ein Geschenk']),
      V('모자', 'das hier', 'Das hier ist eine Mütze.', ['이거', 'das hier'], ['모자|예요', 'ist eine Mütze']),
      V('물', 'mein', 'Das ist mein Wasser.', ['제', 'mein'], ['물|이에요', 'Wasser ist es']),
      V('커피', 'mein', 'Das ist mein Kaffee.', ['제', 'mein'], ['커피|예요', 'Kaffee ist es']),
      V('선물', 'mein', 'Das ist mein Geschenk.', ['제', 'mein'], ['선물|이에요', 'Geschenk ist es']),
      V('모자', 'mein', 'Das ist meine Mütze.', ['제', 'meine'], ['모자|예요', 'Mütze ist es']),
    ],
  },
  {
    id: 'gram-thema',
    rules: [
      {
        form: '은',
        de: 'Thema – nach einem Konsonanten',
        hint: 'Damit sagst du zuerst, worüber du redest: „Was den Sommer angeht: heiß.“',
        example: S('Der Sommer ist heiß.', ['여름|은', 'der Sommer (Thema)'], ['더워요', 'ist heiß']),
      },
      {
        form: '는',
        de: 'Thema – nach einem Vokal',
        hint: '저는 („ich“) kennst du schon – es ist einfach 저 + 는.',
        example: S('Ich komme aus Deutschland.', ['저|는', 'ich (Thema)'], ['독일', 'Deutschland'], ['사람이에요', 'Person bin']),
      },
    ],
    items: [
      G('은 를', 'Ich komme aus Deutschland.', ['저|는', 'ich'], ['독일', 'Deutschland'], ['사람이에요', 'Person bin']),
      G('는 을', 'Ich heiße Jisu.', ['제', 'mein'], ['이름|은', 'Name'], ['지수예요', 'ist Jisu']),
      G('는 을', 'Heute ist es kalt.', ['오늘|은', 'heute'], ['추워요', 'ist es kalt']),
      G('는 을', 'Der Sommer ist heiß.', ['여름|은', 'der Sommer'], ['더워요', 'ist heiß']),
      G('은 를', 'Der Kaffee ist teuer.', ['커피|는', 'der Kaffee'], ['비싸요', 'ist teuer']),
      G('는 을', 'Das Wasser ist billig.', ['물|은', 'das Wasser'], ['싸요', 'ist billig']),
      G('은 를', 'Das Meer ist schön.', ['바다|는', 'das Meer'], ['예뻐요', 'ist schön']),
      G('은 를', 'Diese Mütze ist hübsch.', ['이', 'diese'], ['모자|는', 'Mütze'], ['예뻐요', 'ist hübsch']),
      G('는 을', 'Mein jüngeres Geschwister ist süß.', ['제', 'mein'], ['동생|은', 'jüngeres Geschwister'], ['귀여워요', 'ist süß']),
      G('은 를', 'Ich mag Fleisch.', ['저|는', 'ich'], ['고기를', 'Fleisch'], ['좋아해요', 'mag']),
      G('는 을', 'Mein Mann arbeitet.', ['남편|은', 'der Ehemann'], ['일해요', 'arbeitet']),
      G('는 을', 'Der Winter ist kalt.', ['겨울|은', 'der Winter'], ['추워요', 'ist kalt']),
    ],
    lab: [
      V('커피', 'teuer', 'Der Kaffee ist teuer.', ['커피|는', 'der Kaffee'], ['비싸요', 'ist teuer']),
      V('물', 'teuer', 'Das Wasser ist teuer.', ['물|은', 'das Wasser'], ['비싸요', 'ist teuer']),
      V('모자', 'teuer', 'Die Mütze ist teuer.', ['모자|는', 'die Mütze'], ['비싸요', 'ist teuer']),
      V('가방', 'teuer', 'Die Tasche ist teuer.', ['가방|은', 'die Tasche'], ['비싸요', 'ist teuer']),
      V('커피', 'billig', 'Der Kaffee ist billig.', ['커피|는', 'der Kaffee'], ['싸요', 'ist billig']),
      V('물', 'billig', 'Das Wasser ist billig.', ['물|은', 'das Wasser'], ['싸요', 'ist billig']),
      V('모자', 'billig', 'Die Mütze ist billig.', ['모자|는', 'die Mütze'], ['싸요', 'ist billig']),
      V('가방', 'billig', 'Die Tasche ist billig.', ['가방|은', 'die Tasche'], ['싸요', 'ist billig']),
    ],
  },
  {
    id: 'gram-subjekt',
    rules: [
      {
        form: '이',
        de: 'wer oder was – nach einem Konsonanten',
        hint: 'Steht auch bei 있어요 (ist da / habe ich) und 없어요 (ist nicht da / habe ich nicht).',
        example: S('Ich habe Zeit.', ['시간|이', 'Zeit'], ['있어요', 'ist da']),
      },
      {
        form: '가',
        de: 'wer oder was – nach einem Vokal',
        hint: 'Wer oder was kommt? 비 – der Regen. Darum 비가 와요.',
        example: S('Es regnet.', ['비|가', 'Regen'], ['와요', 'kommt']),
      },
    ],
    items: [
      G('이 를', 'Es regnet.', ['비|가', 'Regen'], ['와요', 'kommt']),
      G('가 을', 'Es schneit.', ['눈|이', 'Schnee'], ['와요', 'kommt']),
      G('가 을', 'Ich habe Zeit.', ['시간|이', 'Zeit'], ['있어요', 'ist da']),
      G('가 을', 'Ich habe kein Geld.', ['돈|이', 'Geld'], ['없어요', 'ist nicht da']),
      G('이 를', 'Ich habe einen festen Freund.', ['남자친구|가', 'ein fester Freund'], ['있어요', 'ist da']),
      G('이 를', 'Ich habe kein Ticket.', ['표|가', 'ein Ticket'], ['없어요', 'ist nicht da']),
      G('이 를', 'Das Wetter ist gut.', ['날씨|가', 'das Wetter'], ['좋아요', 'ist gut']),
      G('이 를', 'Der Bus kommt.', ['버스|가', 'der Bus'], ['와요', 'kommt']),
      G('가 을', 'Wo ist die Toilette?', ['화장실|이', 'die Toilette'], ['어디예요?', 'ist wo?']),
      G('가 을', 'Meine Hände sind kalt.', ['손|이', 'die Hände'], ['차가워요', 'sind kalt']),
      G('이 를', 'Heute kommt ein Freund.', ['오늘', 'heute'], ['친구|가', 'ein Freund'], ['와요', 'kommt']),
      G('가 을', 'Das Gimbap ist lecker.', ['김밥|이', 'das Gimbap'], ['맛있어요', 'ist lecker']),
    ],
    lab: [
      V('돈', 'habe ich', 'Ich habe Geld.', ['돈|이', 'Geld'], ['있어요', 'ist da']),
      V('시간', 'habe ich', 'Ich habe Zeit.', ['시간|이', 'Zeit'], ['있어요', 'ist da']),
      V('표', 'habe ich', 'Ich habe ein Ticket.', ['표|가', 'ein Ticket'], ['있어요', 'ist da']),
      V('남자친구', 'habe ich', 'Ich habe einen festen Freund.', ['남자친구|가', 'ein fester Freund'], ['있어요', 'ist da']),
      V('돈', 'habe ich nicht', 'Ich habe kein Geld.', ['돈|이', 'Geld'], ['없어요', 'ist nicht da']),
      V('시간', 'habe ich nicht', 'Ich habe keine Zeit.', ['시간|이', 'Zeit'], ['없어요', 'ist nicht da']),
      V('표', 'habe ich nicht', 'Ich habe kein Ticket.', ['표|가', 'ein Ticket'], ['없어요', 'ist nicht da']),
      V('남자친구', 'habe ich nicht', 'Ich habe keinen festen Freund.', ['남자친구|가', 'ein fester Freund'], ['없어요', 'ist nicht da']),
    ],
  },
  {
    id: 'gram-objekt',
    rules: [
      {
        form: '을',
        de: 'wen oder was – nach einem Konsonanten',
        hint: 'Markiert das, womit du etwas tust: essen, trinken, kaufen, mögen …',
        example: S('Ich esse Brot.', ['빵|을', 'Brot'], ['먹어요', 'esse ich']),
      },
      {
        form: '를',
        de: 'wen oder was – nach einem Vokal',
        hint: 'Auch Menschen: 친구를 만나요 – „ich treffe einen Freund“.',
        example: S('Ich trinke Kaffee.', ['커피|를', 'Kaffee'], ['마셔요', 'trinke ich']),
      },
    ],
    items: [
      G('을 에', 'Ich trinke Kaffee.', ['커피|를', 'Kaffee'], ['마셔요', 'trinke ich']),
      G('를 에', 'Ich trinke Wasser.', ['물|을', 'Wasser'], ['마셔요', 'trinke ich']),
      G('를 에', 'Ich esse Brot.', ['빵|을', 'Brot'], ['먹어요', 'esse ich']),
      G('를 에', 'Ich esse Gimbap.', ['김밥|을', 'Gimbap'], ['먹어요', 'esse ich']),
      G('을 에', 'Ich treffe einen Freund.', ['친구|를', 'einen Freund'], ['만나요', 'treffe ich']),
      G('를 에', 'Ich kaufe Kleidung.', ['옷|을', 'Kleidung'], ['사요', 'kaufe ich']),
      G('을 에', 'Ich kaufe eine Mütze.', ['모자|를', 'eine Mütze'], ['사요', 'kaufe ich']),
      // Zwei Lücken: Thema und Objekt
      G('은 을', 'Ich mag Fleisch.', ['저|는', 'ich'], ['고기|를', 'Fleisch'], ['좋아해요', 'mag']),
      G('은 을', 'Ich mag das Meer.', ['저|는', 'ich'], ['바다|를', 'das Meer'], ['좋아해요', 'mag']),
      G('은 를', 'Ich mag den Winter.', ['저|는', 'ich'], ['겨울|을', 'den Winter'], ['좋아해요', 'mag']),
      G('는 을', 'Mein jüngeres Geschwister trinkt Milch.', ['동생|은', 'das jüngere Geschwister'], ['우유|를', 'Milch'], ['마셔요', 'trinkt']),
      G('는 을', 'Mein Mann nimmt ein Taxi.', ['남편|은', 'der Ehemann'], ['택시|를', 'ein Taxi'], ['타요', 'nimmt']),
    ],
    lab: [
      V('커피', 'kaufe ich', 'Ich kaufe Kaffee.', ['커피|를', 'Kaffee'], ['사요', 'kaufe ich']),
      V('빵', 'kaufe ich', 'Ich kaufe Brot.', ['빵|을', 'Brot'], ['사요', 'kaufe ich']),
      V('모자', 'kaufe ich', 'Ich kaufe eine Mütze.', ['모자|를', 'eine Mütze'], ['사요', 'kaufe ich']),
      V('꽃', 'kaufe ich', 'Ich kaufe Blumen.', ['꽃|을', 'Blumen'], ['사요', 'kaufe ich']),
      V('커피', 'mag ich', 'Ich mag Kaffee.', ['커피|를', 'Kaffee'], ['좋아해요', 'mag ich']),
      V('빵', 'mag ich', 'Ich mag Brot.', ['빵|을', 'Brot'], ['좋아해요', 'mag ich']),
      V('모자', 'mag ich', 'Ich mag Mützen.', ['모자|를', 'Mützen'], ['좋아해요', 'mag ich']),
      V('꽃', 'mag ich', 'Ich mag Blumen.', ['꽃|을', 'Blumen'], ['좋아해요', 'mag ich']),
    ],
  },
  {
    id: 'gram-ort',
    rules: [
      {
        form: '에',
        de: 'wo etwas ist oder wohin es geht',
        hint: 'Bei 있어요 (ist da) und 가요 (gehe / fahre) steht 에. Vokal oder Konsonant davor ist hier egal.',
        example: S('Ich gehe auf den Markt.', ['시장|에', 'auf den Markt'], ['가요', 'gehe ich']),
      },
      {
        form: '에서',
        de: 'wo du etwas tust',
        hint: 'Sobald an dem Ort etwas passiert – arbeiten, essen, kaufen –, steht 에서.',
        example: S('Ich arbeite im Hotel.', ['호텔|에서', 'im Hotel'], ['일해요', 'arbeite ich']),
      },
    ],
    items: [
      G('에서 이', 'Ich gehe auf den Markt.', ['시장|에', 'auf den Markt'], ['가요', 'gehe ich']),
      G('에서 을', 'Ich bin zu Hause.', ['집|에', 'zu Hause'], ['있어요', 'bin ich']),
      G('에서 이', 'Ich fahre zum Flughafen.', ['공항|에', 'zum Flughafen'], ['가요', 'fahre ich']),
      G('에서 가', 'Ich fahre ans Meer.', ['바다|에', 'ans Meer'], ['가요', 'fahre ich']),
      G('에 을', 'Ich koche in der Küche.', ['부엌|에서', 'in der Küche'], ['요리해요', 'koche ich']),
      G('에 을', 'Ich ruhe mich im Zimmer aus.', ['방|에서', 'im Zimmer'], ['쉬어요', 'ruhe ich mich aus']),
      G('에 을', 'Ich arbeite im Hotel.', ['호텔|에서', 'im Hotel'], ['일해요', 'arbeite ich']),
      // Zwei Lücken: Ort und was du schon kennst
      G('에 을', 'Ich trinke im Café Kaffee.', ['카페|에서', 'im Café'], ['커피|를', 'Kaffee'], ['마셔요', 'trinke ich']),
      G('에 을', 'Ich kaufe auf dem Markt eine Mütze.', ['시장|에서', 'auf dem Markt'], ['모자|를', 'eine Mütze'], ['사요', 'kaufe ich']),
      G('에 을', 'Ich treffe am Bahnhof einen Freund.', ['역|에서', 'am Bahnhof'], ['친구|를', 'einen Freund'], ['만나요', 'treffe ich']),
      G('는 에서', 'Die Toilette ist links.', ['화장실|은', 'die Toilette'], ['왼쪽|에', 'auf der linken Seite'], ['있어요', 'ist']),
      G('이 에서', 'Ein Freund von mir ist im Café.', ['친구|가', 'ein Freund'], ['카페|에', 'im Café'], ['있어요', 'ist']),
    ],
    lab: [
      V('카페', 'bin ich', 'Ich bin im Café.', ['카페|에', 'im Café'], ['있어요', 'bin ich']),
      V('시장', 'bin ich', 'Ich bin auf dem Markt.', ['시장|에', 'auf dem Markt'], ['있어요', 'bin ich']),
      V('집', 'bin ich', 'Ich bin zu Hause.', ['집|에', 'zu Hause'], ['있어요', 'bin ich']),
      V('카페', 'gehe ich', 'Ich gehe ins Café.', ['카페|에', 'ins Café'], ['가요', 'gehe ich']),
      V('시장', 'gehe ich', 'Ich gehe auf den Markt.', ['시장|에', 'auf den Markt'], ['가요', 'gehe ich']),
      V('집', 'gehe ich', 'Ich gehe nach Hause.', ['집|에', 'nach Hause'], ['가요', 'gehe ich']),
      V('카페', 'arbeite ich', 'Ich arbeite im Café.', ['카페|에서', 'im Café'], ['일해요', 'arbeite ich']),
      V('시장', 'arbeite ich', 'Ich arbeite auf dem Markt.', ['시장|에서', 'auf dem Markt'], ['일해요', 'arbeite ich']),
      V('집', 'arbeite ich', 'Ich arbeite zu Hause.', ['집|에서', 'zu Hause'], ['일해요', 'arbeite ich']),
    ],
  },
]

export const grammarTopic = (id: string) => GRAMMAR_TOPICS.find((t) => t.id === id)
