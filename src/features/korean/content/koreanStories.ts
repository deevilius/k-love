/**
 * Mini-Geschichten: ein paar Sätze aus bekannten Wörtern plus wenige neue (verständlicher Input, „i+1“).
 * Jedes Wort lässt sich antippen; danach kommen drei Verständnisfragen auf Deutsch.
 * Nur Daten – die Logik steht in hangul.ts und gamify.ts.
 */

import type { Sentence } from './koreanContent'

export interface StoryQuestion {
  q: string
  options: string[]
  answer: string
}

export interface Story {
  id: string
  title: string
  emoji: string
  /** Wird frei, sobald diese Stufe bestanden ist */
  requires: string
  /** Bonus-Geschichte einer Season: frei, sobald sie im Seasonpass abgeholt wurde */
  season?: string
  /** Gehört zum Weihnachtsspecial: steht dort statt bei den Mini-Geschichten */
  special?: 'xmas'
  lines: Sentence[]
  questions: StoryQuestion[]
}

const S = (de: string, ...pairs: [string, string][]): Sentence => ({
  ko: pairs.map(([ko]) => ko).join(' '),
  de,
  tokens: pairs.map(([ko, d]) => ({ ko, de: d })),
})

export const STORIES: Story[] = [
  {
    id: 'anruf',
    title: 'Der verpasste Anruf',
    emoji: '📞',
    requires: 'saetze1',
    lines: [
      S('Oppa, wo bist du?', ['오빠,', 'Oppa'], ['어디야?', 'wo bist du?']),
      S('Warum gehst du nicht ans Telefon?', ['왜', 'warum'], ['전화', 'Telefon'], ['안', 'nicht'], ['받아?', 'nimmst du ab?']),
      S('Sorry, ich war in einer Besprechung.', ['미안,', 'sorry'], ['회의', 'Besprechung'], ['중이었어.', 'war gerade in']),
      S('Schon gut. Ich habe dich vermisst.', ['괜찮아.', 'schon gut'], ['보고', 'sehen'], ['싶었어.', 'wollte ich']),
      S('Ich auch. Bis morgen!', ['나도.', 'ich auch'], ['내일', 'morgen'], ['봐!', 'sehen wir uns']),
    ],
    questions: [
      { q: 'Warum ist Oppa nicht rangegangen?', options: ['Er war in einer Besprechung', 'Er hat geschlafen', 'Sein Handy war leer', 'Er war beim Essen'], answer: 'Er war in einer Besprechung' },
      { q: 'Was sagt sie, nachdem er sich entschuldigt hat?', options: ['Schon gut, ich hab dich vermisst', 'Lass uns Schluss machen', 'Lüg mich nicht an', 'Ich habe Hunger'], answer: 'Schon gut, ich hab dich vermisst' },
      { q: 'Wann sehen sich die beiden?', options: ['Morgen', 'Heute Abend', 'Am Wochenende', 'Nächste Woche'], answer: 'Morgen' },
    ],
  },
  {
    id: 'familienessen',
    title: 'Familienessen',
    emoji: '🍲',
    requires: 'familie',
    lines: [
      S('Heute isst die ganze Familie zusammen.', ['오늘은', 'heute'], ['가족이랑', 'mit der Familie'], ['밥', 'Essen'], ['먹는', 'essen'], ['날이야.', 'ist der Tag']),
      S('Oma hat Kimchi-Eintopf gekocht.', ['할머니가', 'Oma'], ['김치찌개를', 'Kimchi-Eintopf'], ['만들었어.', 'hat gemacht']),
      S('Mein kleiner Bruder isst nur Fleisch.', ['동생은', 'jüngeres Geschwister'], ['고기만', 'nur Fleisch'], ['먹어.', 'isst']),
      S('Papa trinkt Soju.', ['아빠는', 'Papa'], ['소주를', 'Soju'], ['마셔.', 'trinkt']),
      S('Alle zusammen: Guten Appetit!', ['다 같이', 'alle zusammen'], ['잘 먹겠습니다!', 'Guten Appetit!']),
    ],
    questions: [
      { q: 'Wer hat gekocht?', options: ['Oma', 'Mama', 'Papa', 'Opa'], answer: 'Oma' },
      { q: 'Was isst das jüngere Geschwister?', options: ['Nur Fleisch', 'Nur Reis', 'Nur Gemüse', 'Gar nichts'], answer: 'Nur Fleisch' },
      { q: 'Was trinkt Papa?', options: ['Soju', 'Bier', 'Kaffee', 'Milch'], answer: 'Soju' },
    ],
  },
  {
    id: 'cafe-date',
    title: 'Date im Café',
    emoji: '☕',
    requires: 'cafe',
    season: 's1',
    lines: [
      S('Herzlich willkommen!', ['어서 오세요!', 'herzlich willkommen']),
      S('Zwei Iced Americano, bitte.', ['아이스', 'Eis-'], ['아메리카노', 'Americano'], ['두', 'zwei'], ['잔', 'Tassen'], ['주세요.', 'bitte geben Sie mir']),
      S('Und einen Kuchen, bitte.', ['케이크도', 'auch Kuchen'], ['하나', 'einen'], ['주세요.', 'bitte geben Sie mir']),
      S('Zum Mitnehmen?', ['포장이에요?', 'zum Mitnehmen?']),
      S('Nein, wir essen hier.', ['아니요,', 'nein'], ['여기서', 'hier'], ['먹을게요.', 'essen wir']),
    ],
    questions: [
      { q: 'Wie viele Kaffee bestellen sie?', options: ['Zwei', 'Einen', 'Drei', 'Vier'], answer: 'Zwei' },
      { q: 'Was bestellen sie noch dazu?', options: ['Einen Kuchen', 'Ein Brot', 'Eine Milch', 'Ramyeon'], answer: 'Einen Kuchen' },
      { q: 'Nehmen sie alles mit?', options: ['Nein, sie essen im Café', 'Ja, alles', 'Nur den Kuchen', 'Nur den Kaffee'], answer: 'Nein, sie essen im Café' },
    ],
  },
  {
    id: 'erster-schnee',
    title: 'Der erste Schnee',
    emoji: '❄️',
    requires: 'gefuehle',
    season: 's2',
    lines: [
      S('Wow, der erste Schnee!', ['와,', 'wow'], ['첫눈이다!', 'der erste Schnee!']),
      S('Lass uns treffen, wenn der erste Schnee fällt.', ['첫눈', 'erster Schnee'], ['오는', 'fallend'], ['날에', 'am Tag'], ['만나자.', 'treffen wir uns']),
      S('Mir ist so kalt.', ['너무', 'so sehr'], ['추워.', 'kalt']),
      S('Nimm meine Hand.', ['내', 'meine'], ['손', 'Hand'], ['잡아.', 'nimm']),
      S('Schön warm.', ['따뜻하다.', 'schön warm']),
    ],
    questions: [
      { q: 'Was fällt vom Himmel?', options: ['Der erste Schnee', 'Regen', 'Kirschblüten', 'Blätter'], answer: 'Der erste Schnee' },
      { q: 'Wie fühlt sie sich draußen?', options: ['Ihr ist kalt', 'Ihr ist heiß', 'Sie ist müde', 'Sie hat Hunger'], answer: 'Ihr ist kalt' },
      { q: 'Was soll sie tun?', options: ['Seine Hand nehmen', 'Nach Hause gehen', 'Kaffee trinken', 'Ihn anrufen'], answer: 'Seine Hand nehmen' },
    ],
  },
  {
    // In Korea ist Heiligabend vor allem ein Tag für Pärchen – mit Date, Weihnachtskuchen und kleinem Geschenk
    id: 'heiligabend',
    title: 'Date an Heiligabend',
    emoji: '🎄',
    requires: 'dialoge1',
    special: 'xmas',
    lines: [
      S('Frohe Weihnachten!', ['메리', 'frohe'], ['크리스마스!', 'Weihnachten!']),
      S('Heute ist Heiligabend.', ['오늘은', 'heute'], ['크리스마스', 'Weihnachts-'], ['이브야.', 'Vorabend ist es']),
      S('Lass uns zusammen Kuchen essen.', ['같이', 'zusammen'], ['케이크', 'Kuchen'], ['먹자.', 'lass uns essen']),
      S('Das hier ist ein Geschenk für dich.', ['이거', 'das hier'], ['선물이야.', 'ist ein Geschenk']),
      S('Wow, ein Schal! Danke.', ['와,', 'wow'], ['목도리다!', 'ein Schal!'], ['고마워.', 'danke']),
      S('Lass uns auch nächstes Jahr zusammen sein.', ['내년에도', 'auch nächstes Jahr'], ['같이', 'zusammen'], ['있자.', 'lass uns sein']),
    ],
    questions: [
      { q: 'Welcher Tag ist heute?', options: ['Heiligabend', 'Neujahr', 'Chuseok', 'Valentinstag'], answer: 'Heiligabend' },
      { q: 'Was essen die beiden zusammen?', options: ['Kuchen', 'Kimchi-Eintopf', 'Ramyeon', 'Reiskuchen'], answer: 'Kuchen' },
      { q: 'Was ist im Geschenk?', options: ['Ein Schal', 'Handschuhe', 'Eine Kette', 'Blumen'], answer: 'Ein Schal' },
    ],
  },
]

export const story = (id: string) => STORIES.find((s) => s.id === id)

/** Die Mini-Geschichten ohne Specials (die stehen in ihrem eigenen Bereich) */
export const CORE_STORIES = STORIES.filter((s) => !s.special)

/** Die Geschichten des Weihnachtsspecials */
export const XMAS_STORIES = STORIES.filter((s) => s.special === 'xmas')
