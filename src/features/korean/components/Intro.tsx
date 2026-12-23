import GrammarLab from './GrammarLab'
import { useMemo } from 'react'
import { CONSONANT_FAMILIES, DOUBLE_STEPS, LETTER_STEPS, letter } from '../logic/letters'
import { ROUND_SIZE, type Lesson } from '../logic/lessons'
import { compose } from '../logic/syllables'
import { lessonCards } from '../logic/lessonCards'
import { speakKorean, useSpeech } from '../speech/speech'
import { CONTRASTS } from '../content/koreanContent'

const PREVIEW: Record<string, string> = {
  silben1: '가 너 도 루',
  hoerbau1: '🔊 ㄱ + ㅏ = ?',
  familien: 'ㄱ→ㅋ  ㅅ→ㅈ→ㅊ  ㅏ→ㅑ',
  hoerbau2: '🔊 ㅂ + ㅏ + ㅂ = ?',
  batchim: '간 공 밥 일',
  woerter: '사랑해',
  bauen: 'ㄱ+ㅏ+ㄴ = 간',
  bedeutung: '사랑해 = ?',
  hoeflich: '안녕하세요',
  essen: '떡볶이 김밥',
  gefuehle: '설레 행복해',
  zahlen: '하나 둘 셋',
  zahlen2: '열하나 열둘 스물',
  zahlen3: '서른 마흔 쉰 … 백',
  zahlen4: '서른 + 셋 = 서른셋',
  sino1: '일 이 삼 사 오',
  sino2: '이 + 십 + 오 = 25',
  antippen: '사 + 랑 + 해',
  saetze1: '나는 너를 좋아해',
  saetze2: '왜 전화 안 받아?',
  hoeren1: '🔊 가 카 까',
  hoeren2: '🔊 사랑해',
  cafe: '아메리카노 주세요',
  familie: '할머니 동생',
  reisen: '공항 비행기',
  einkaufen: '치마 신발 가방',
  wetter: '비 바람 하늘',
  zuhause: '집 방 부엌',
  luecken: '오빠, ＿＿?',
  dialoge1: '밥 먹었어? → 아직!',
  saetze3: '표 하나 주세요',
  saetze4: '오늘 날씨가 좋아요',
  dialoge2: '몇 살이에요? → 스무 살!',
  nachsprechen: '🎙️ 안녕하세요',
  winter: '첫눈 목도리 붕어빵',
  wintersaetze: '첫눈이 와요!',
  winterdialoge: '뭐 마실래요? → 핫초코요.',
  'gram-ist': '물이에요 / 커피예요',
  'gram-thema': '여름은 / 저는',
  'gram-subjekt': '시간이 / 비가',
  'gram-objekt': '빵을 / 커피를',
  'gram-ort': '집에 / 집에서',
  weihnachten: '🎄 메리 크리스마스',
  weihnachtssaetze: '눈이 와요!',
  weihnachtsdialoge: '케이크 먹을래? → 응!',
  weihnachtsschreiben: '눈 + 사 + 람',
  weihnachtshoeren: '🔊 메리 크리스마스',
  weihnachtsluecken: '눈이 ＿＿!',
}
export const preview = (l: Lesson) => (l.kind === 'letters' ? [...l.letters].join(' ') : PREVIEW[l.id] ?? '')

// ---------- Einführung vor der Runde ----------

const CARD_NOUN: Partial<Record<Lesson['kind'], string>> = {
  sentences: 'Sätze',
  cloze: 'Sätze',
  dialog: 'Dialoge',
  listen: 'Lautgruppen',
  speak: 'Wörter und Sätze',
  families: 'Familien und Regeln',
  grammar: 'Regeln und Sätze',
}

/** Erklärungen für die Wort-Stufen: worum es geht und was man sich merken kann */
const LESSON_TIPS: Record<string, string[]> = {
  bedeutung: [
    'Lesen kannst du diese Wörter schon – jetzt lernst du, was sie bedeuten. Viele davon hörst du in fast jeder Folge.',
    'Familienwörter wie 오빠 oder 언니 hängen davon ab, wer spricht: Eine Frau sagt zum älteren Bruder 오빠, ein Mann sagt 형.',
  ],
  hoeflich: [
    'Koreanisch hat Höflichkeitsstufen. Gegenüber Fremden, Älteren und im Laden endet vieles auf -요 oder -니다 – das ist höflich.',
    'Unter Freunden fällt die Endung weg (반말, „Du-Sprache“). In Dramen hörst du beides – oft ist es ein Zeichen, wie nah sich zwei Figuren sind.',
  ],
  essen: [
    'Essen ist in Dramen überall – vom 라면 um Mitternacht bis zum 삼겹살-Grillabend mit den Kollegen.',
    'Viele Gerichte heißen nach ihren Zutaten: 김밥 ist eine Reisrolle mit Seetang, in 비빔밥 wird der Reis (밥) mit Gemüse vermischt.',
  ],
  gefuehle: [
    'Gefühle sagt man im Koreanischen meist ohne „ich“ – 배고파 heißt einfach „hungrig“ und bedeutet je nach Lage „Ich habe Hunger“ oder „Hast du Hunger?“.',
    'Diese Formen sind locker (unter Freunden). Höflich hängt man -요 an.',
  ],
  zahlen: [
    'Koreanisch hat zwei Zahlensysteme. Hier lernst du die koreanischen Zahlwörter von 하나 (1) bis 열 (10).',
    'Damit zählt man Dinge, sagt sein Alter und die Uhrzeit (die Stunden). Für Geld, Datum und Minuten gibt es ein zweites System – das lernst du in „Geld & Datum: 1–10“.',
    'Geh die Karten in Ruhe durch und zähl laut mit – die Merkhilfen helfen bei den Zahlen, die sich ähnlich anhören.',
  ],
  zahlen2: [
    'Von 11 bis 19 brauchst du kein einziges neues Zahlwort: Du sagst 열 (10) und hängst die Zahl von 1 bis 9 an. 열 + 하나 = 열하나 (11).',
    'Nur die 20 ist neu: 스물.',
    'Vor einem Zählwort werden einige Zahlen kürzer: 하나 → 한, 둘 → 두, 셋 → 세, 넷 → 네, 스물 → 스무. Darum heißt elf Uhr 열한 시 und zwanzig Jahre alt 스무 살.',
  ],
  zahlen3: [
    'Jeder Zehner hat ein eigenes Wort, von 서른 (30) bis 아흔 (90). 열 und 스물 kennst du schon.',
    'Ab 60 helfen dir die Einer: 여섯 → 예순, 일곱 → 일흔, 여덟 → 여든, 아홉 → 아흔. Nur 서른, 마흔 und 쉰 musst du dir einzeln merken.',
    'Die 100 heißt 백. Dieses Wort gilt für beide koreanischen Zahlensysteme.',
  ],
  zahlen4: [
    'Jetzt setzt du zusammen: erst der Zehner, dann der Einer. 서른 (30) + 셋 (3) = 서른셋 (33). Anders als im Deutschen also „dreißig-drei“.',
    'Hier übst du 15 Beispiele. Mit demselben Bauplan kannst du danach jede Zahl von 21 bis 99 sagen.',
    'So nennst du auch dein Alter: 서른세 살 heißt 33 Jahre alt. Vor 살 werden 하나, 둘, 셋, 넷 wieder zu 한, 두, 세, 네.',
  ],
  sino1: [
    'Das ist das zweite Zahlensystem. Es kommt aus dem Chinesischen, darum heißt es sinokoreanisch – auf den Karten steht kurz „sino“.',
    'Du brauchst es für Geld, Datum, Minuten und Telefonnummern: 삼월 오일 ist der 5. März, 십 분 sind zehn Minuten.',
    'Für Alter, Stunden und Dinge bleibst du bei 하나, 둘, 셋. Bei der Uhrzeit triffst du beide: 세 시 십 분 heißt 3:10 Uhr.',
  ],
  sino2: [
    'Hier reicht Rechnen: 이 (2) + 십 (10) = 이십 (20), dazu 오 (5) = 이십오 (25). Neue Wörter brauchst du bis 99 keine.',
    'Neu ist nur 백 (100). Preise gehen danach mit 천 (1.000) und 만 (10.000) weiter: 오천 원 sind 5.000 Won.',
    'Achte auf den Klang: Vor einem Vokal rutscht das ㅂ von 십 zur nächsten Silbe (십일 → „si-bil“), und 십육 spricht man „sim-nyuk“.',
  ],
  antippen: ['Du kennst diese Wörter vom Lesen. Jetzt schreibst du sie selbst – geh sie vorher noch einmal durch und achte darauf, welche Silben dazugehören.'],
  cafe: [
    'Mit diesen Wörtern kommst du durch jedes Café und jeden 편의점 in Seoul.',
    'Viele sind englische Lehnwörter – 카페, 케이크, 택시. Sprich sie laut auf Englisch und dann koreanisch: Der Klang ist ähnlich, aber jede Silbe endet weicher.',
  ],
  familie: [
    'In Korea nennt man sich selten beim Namen, sondern nach der Beziehung: 할머니, 오빠, 동생 …',
    'Verliebte und Ehepaare haben eigene Kosenamen – 자기야 hörst du in fast jeder Romanze, 여보 eher bei Ehepaaren.',
  ],
  reisen: [
    'Mit diesen Wörtern findest du dich in Korea zurecht – vom 공항 (Flughafen) bis zum 호텔.',
    'Nach dem Weg fragst du ganz einfach: Ort nennen und 어디예요? anhängen. 호텔이 어디예요? heißt „Wo ist das Hotel?“.',
  ],
  einkaufen: [
    'Ob auf dem 시장 (Markt) oder im Kaufhaus: Mit 비싸요 (teuer) und 싸요 (billig) kannst du schon mitreden.',
    'Alle Farben hier enden auf 색 – das heißt „Farbe“. 빨간색 ist also wörtlich „rote Farbe“.',
  ],
  wetter: [
    'Regen „kommt“ im Koreanischen: 비가 와요 heißt „Es regnet“.',
    'Die vier Jahreszeiten sind 봄, 여름, 가을 und 겨울. In Dramen steht der Frühling oft für eine neue Liebe.',
  ],
  zuhause: [
    'Viele Verben entstehen aus einem Wort und 해요 („ich mache“): 요리 (Kochen) + 해요 = 요리해요, „ich koche“.',
    '„Ich“ lässt man meist weg. 일해요 kann je nach Lage „ich arbeite“, „er arbeitet“ oder „sie arbeitet“ heißen.',
  ],
  saetze3: [
    'Kleine Endungen zeigen, wohin es geht: -에 heißt hier „nach“ oder „zu“ (시장에 가요), -(으)로 „in Richtung“ oder „mit“ (오른쪽으로 가세요, 버스로 가요).',
  ],
  saetze4: [
    'Achte auf den Ort: -에 steht, wo etwas ist (집에 있어요), -에서, wo du etwas tust (부엌에서 요리해요).',
  ],
  dialoge2: [
    'Hier sprechen die Leute höflich miteinander, darum endet fast alles auf -요. So redest du mit Fremden, im Laden und im Hotel.',
    'Auf 몇 살이에요? (Wie alt?) und 몇 시예요? (Wie spät?) antwortest du mit den koreanischen Zahlen: 스무 살, 열한 시.',
  ],
  winter: [
    '첫눈, der erste Schnee, ist in Korea etwas Besonderes: Wer ihn zusammen mit seinem Schwarm sieht, bei dem wird es Liebe, heißt es. Darum fällt er in Dramen immer genau im richtigen Moment.',
    'Zum Winter gehört das Essen vom Straßenstand: 붕어빵, 호떡 und 군고구마 wärmen auch die Hände.',
    '눈 heißt Schnee und auch Auge. In 첫눈 und 눈싸움 ist der Schnee gemeint.',
  ],
  wintersaetze: [
    '-이 oder -가 zeigt, um wen oder was es geht (손이 차가워요), -을 oder -를, womit du etwas tust (코트를 입으세요). Nach einem Schlusskonsonanten steht -이 und -을, sonst -가 und -를.',
    'Mit -(으)세요 bittest du höflich um etwas: 입으세요 heißt „Ziehen Sie an“, 잡으세요 „Nehmen Sie“.',
  ],
  winterdialoge: [
    'Mit -(으)ㄹ래요? fragst du, worauf jemand Lust hat: 뭐 마실래요? heißt „Was möchten Sie trinken?“.',
    'Am Straßenstand hörst du beide Zahlensysteme: 세 개에 이천 원 – drei Stück (세, koreanisch) für 2.000 Won (이천, sinokoreanisch).',
  ],
  'gram-ist': [
    'Im Deutschen stehen kleine Wörter vor dem Nomen: der, die, das, ein, im. Im Koreanischen hängt man stattdessen kleine Endungen hinten an. Mit ihnen baust du eigene Sätze.',
    'Die erste Endung heißt „ist“. Es gibt sie in zwei Formen, damit sie sich leicht aussprechen lässt: 이에요 nach einem Konsonanten, 예요 nach einem Vokal.',
    '„Mein“ heißt 제, zum Beispiel 제 가방 (meine Tasche). Bei Mama, Papa oder dem Ehemann sagt man lieber 우리, also „unser“: 우리 엄마, 우리 남편.',
  ],
  'gram-thema': [
    '은 und 는 markieren das Thema: Du sagst zuerst, worum es geht, und danach, was damit ist.',
    'Manchmal schwingt dabei ein Vergleich mit: 커피는 비싸요 kann auch heißen „Kaffee ist teuer (anderes nicht)“.',
    '은 und 는 bedeuten dasselbe. Welche Form passt, entscheidet nur der letzte Laut des Wortes davor.',
  ],
  'gram-subjekt': [
    '이 und 가 zeigen, wer oder was etwas tut oder da ist.',
    '„Ich habe Zeit“ heißt wörtlich „Zeit ist da“: 시간이 있어요. Darum steht bei 있어요 und 없어요 die Endung 이 oder 가.',
    'Oft wären 은/는 und 이/가 beide möglich und klingen nur etwas anders. Hier musst du dich nie zwischen den beiden entscheiden.',
  ],
  'gram-objekt': [
    '을 und 를 markieren das, womit du etwas tust: was du isst, trinkst, kaufst oder magst. Das Verb kommt danach.',
    'Am Ende der Stufe hängst du zwei Endungen in einem Satz an: 는 oder 은 an die Person, 를 oder 을 an die Sache.',
    'Im Gespräch lassen Koreaner 을 und 를 oft weg. In Dramen hörst du sie darum seltener.',
  ],
  'gram-ort': [
    'Bei Orten zählt nicht der letzte Laut, sondern was dort passiert: 에 für „ist dort“ und „geht dorthin“, 에서 für alles, was du dort tust.',
    'Darum heißt es 집에 있어요 (ich bin zu Hause), aber 집에서 일해요 (ich arbeite zu Hause).',
  ],
  weihnachten: [
    'Weihnachten feiert man in Korea anders als bei uns: Es ist ein Fest für Paare und Freunde. Heiligabend (크리스마스 이브) ist der Abend für Dates, Lichterspaziergänge und eine Torte vom Bäcker. Familie trifft man eher zu Neujahr.',
    'Viele Wörter kommen aus dem Englischen: 크리스마스, 트리, 캐럴. Wo das Englische Konsonanten aneinanderreiht, schiebt Koreanisch ein ㅡ dazwischen – darum hat 크리스마스 fünf Silben.',
    'Achtung bei 눈: Es heißt Schnee, aber auch Auge. Was gemeint ist, verrät der Satz.',
  ],
  weihnachtssaetze: [
    '메리 크리스마스 sagt man zu allen, auch höflich. Ab Ende Dezember wünscht man sich dann 새해 복 많이 받으세요 – wörtlich „Empfange im neuen Jahr viel Glück“.',
    'Schnee „kommt“ im Koreanischen: 눈이 와요 heißt „Es schneit“. Genauso sagt man 비가 와요 für „Es regnet“.',
  ],
  weihnachtsdialoge: [
    'Auf einen Gruß antwortet man oft mit demselben Gruß und einem 너도 (du auch) davor – oder höflich mit 네 und dem Gruß.',
    'In Dramen ist Heiligabend der Abend für das große Date. Wer fragt „이브에 시간 있어?“, meint selten nur Kaffee.',
  ],
  weihnachtsschreiben: [
    'Lange Lehnwörter wie 크리스마스 schreibst du Silbe für Silbe: 크-리-스-마-스. Sprich sie dabei leise mit, dann findest du die Reihenfolge von selbst.',
  ],
  weihnachtshoeren: [
    'Lehnwörter klingen auf Koreanisch anders als im Englischen: Jede Silbe bekommt einen eigenen Vokal. Hör bei 크리스마스 auf die fünf gleichmäßigen Silben.',
    '눈 (Schnee) und 눈사람 (Schneemann) fangen gleich an – hör bis zum Ende hin.',
  ],
  weihnachtsluecken: [
    'Die Endungen helfen dir: -을/-를 markiert, was man nimmt oder mag (캐럴을 좋아해), -이/-가 wer oder was etwas tut (눈이 와요).',
  ],
}

/** Erklärungen, die eine Stufe mitbringt (Tipps aus LESSON_TIPS) */
function Tips({ lesson }: { lesson: Lesson }) {
  return (
    <>
      {LESSON_TIPS[lesson.id]?.map((t) => (
        <p key={t} className="text-stone-700 dark:text-rose-100/80">
          {t}
        </p>
      ))}
    </>
  )
}

export default function Intro({
  lesson,
  practiced,
  onLearn,
  onStart,
  onBack,
}: {
  lesson: Lesson
  /** Stufe wurde schon geübt – dann darf man direkt starten */
  practiced: boolean
  onLearn: () => void
  onStart: () => void
  onBack: () => void
}) {
  const voice = useSpeech().any
  const cards = useMemo(() => lessonCards(lesson), [lesson])
  // Erst lernen, dann üben: Beim ersten Mal führt der Weg über die Lernkarten
  const mustLearn = cards.length > 0 && !practiced

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <button type="button" className="btn-ghost -ml-3" onClick={onBack}>
        ← Übersicht
      </button>
      <h1 className="h-display text-2xl font-bold">{lesson.title}</h1>

      {lesson.kind === 'letters' && (
        <>
          <p className="text-sm text-stone-600 dark:text-rose-100/70">Das sind die neuen Zeichen{voice ? ' – tippe eins an, um es zu hören' : ''}. Mit den Lernkarten gehst du sie danach einzeln durch, dann kommen zehn Fragen.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {[...lesson.letters].map((c) => {
              const l = letter(c)!
              return (
                <button key={c} type="button" onClick={() => speakKorean(l.say)} className="card flex items-center gap-4 p-4 text-left transition hover:shadow-md">
                  <span className="ko w-14 text-center text-5xl font-bold text-pink-700 dark:text-pink-300">{c}</span>
                  <span className="text-sm">
                    <span className="block text-base font-extrabold">{l.rom}</span>
                    <span className="text-stone-600 dark:text-rose-100/70">{l.hint}</span>
                  </span>
                  {voice && <span className="ml-auto text-lg" aria-hidden>🔊</span>}
                </button>
              )
            })}
          </div>
        </>
      )}

      {lesson.id === 'silben1' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>Koreanisch schreibt man nicht Buchstabe für Buchstabe, sondern in <b>Silbenblöcken</b>: ein Konsonant, dann ein Vokal.</p>
          <Blocks items={[['ㄱ', 'ㅏ'], ['ㄴ', 'ㅓ'], ['ㅁ', 'ㅣ']]} note="Senkrechter Vokal (ㅏ ㅓ ㅣ) → rechts daneben" />
          <Blocks items={[['ㄱ', 'ㅗ'], ['ㄷ', 'ㅜ'], ['ㅅ', 'ㅡ']]} note="Waagerechter Vokal (ㅗ ㅜ ㅡ) → darunter" />
          <Blocks items={[['ㅇ', 'ㅏ'], ['ㅇ', 'ㅜ']]} note="Beginnt die Silbe mit einem Vokal, steht davor das stumme ㅇ" />
        </div>
      )}

      {lesson.id === 'batchim' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>
            Unten im Block kann noch ein Konsonant stehen – der <b>Schlusskonsonant</b> (Batchim). Am Silbenende klingen manche Zeichen anders:
          </p>
          <Blocks items={[['ㄱ', 'ㅏ', 'ㄴ'], ['ㅂ', 'ㅏ', 'ㅂ'], ['ㄱ', 'ㅗ', 'ㅇ'], ['ㅇ', 'ㅣ', 'ㄹ']]} note="ㄱ → k, ㄹ → l, ㅂ → p, ㅇ → ng" />
          <p className="text-stone-600 dark:text-rose-100/70">Neu sind auch die behauchten Konsonanten und die Vokale mit j aus den Stufen davor.</p>
        </div>
      )}

      {lesson.kind === 'families' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>
            Hangul wurde geplant erfunden: Die Zeichen sind keine Zufallsformen, sondern <b>Familien</b>. Wer das System kennt, muss sich nicht 24 Zeichen einzeln merken, sondern nur
            ein paar Grundformen und Regeln.
          </p>
          <p>
            <b>1. Die Grundform zeigt den Mund.</b> Jede Konsonanten-Familie entsteht an derselben Stelle:
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CONSONANT_FAMILIES.map((f) => (
              <div key={f.base} className="rounded-xl bg-rose-50 px-3 py-2 dark:bg-white/5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <Chars chars={f.members} />
                  <span className="font-semibold">{f.place}</span>
                </div>
                <div className="text-xs text-stone-600 dark:text-rose-100/70">{f.picture}</div>
              </div>
            ))}
          </div>
          <p>
            <b>2. Ein Strich mehr heißt mehr Hauch.</b> Gleiche Stelle im Mund, nur kräftiger:
          </p>
          <Steps steps={LETTER_STEPS.filter((s) => letter(s.to)!.kind === 'consonant').map((s) => [s.from, s.to])} />
          <p>
            <b>3. Bei Vokalen macht ein zweiter Strich ein j davor</b>, und ein ㅣ dahinter macht aus ㅏ ein ä und aus ㅓ ein e:
          </p>
          <Steps steps={LETTER_STEPS.filter((s) => letter(s.to)!.kind === 'vowel').map((s) => [s.from, s.to])} />
          <p className="text-stone-600 dark:text-rose-100/70">
            Später kommt noch eine Regel dazu: Doppelt geschrieben klingt hart und angespannt, z. B. {DOUBLE_STEPS.map(([a, b]) => `${a}→${b}`).join(', ')}.
          </p>
        </div>
      )}

      {lesson.kind === 'listenBuild' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>
            Jetzt geht es <b>vom Ohr zur Schrift</b>: Du hörst eine Silbe und baust sie aus einzelnen Zeichen. So verbindest du Laut und Zeichen direkt – genau das brauchst du,
            wenn du später Wörter aus Dramen aufschreiben willst.
          </p>
          <Blocks
            items={lesson.finals.some(Boolean) ? [['ㅂ', 'ㅏ', 'ㅂ'], ['ㄱ', 'ㅗ', 'ㅇ'], ['ㅎ', 'ㅏ']] : [['ㄱ', 'ㅏ'], ['ㄴ', 'ㅜ'], ['ㅁ', 'ㅓ']]}
            note={lesson.finals.some(Boolean) ? 'Anlaut + Vokal + Schlusskonsonant – manche Silben haben keinen' : 'Erst der Anlaut, dann der Vokal'}
          />
          <p className="text-stone-600 dark:text-rose-100/70">
            Unter den Kacheln sind ähnliche Zeichen (ㄱ und ㅋ, ㅓ und ㅗ …) – hör genau hin. Taste R spielt nochmal ab, L langsam. Kommst du nicht weiter, hilft „💡 Tipp“ (T).
          </p>
        </div>
      )}

      {lesson.kind === 'words' && (
        <div className="card space-y-2 p-5 text-sm leading-relaxed">
          <p>Jetzt liest du echte Wörter, die in fast jedem Drama vorkommen – von 사랑해 bis 대박. Nach jeder Antwort siehst du, was das Wort bedeutet.</p>
          <p className="text-stone-600 dark:text-rose-100/70">Tipp: Silbe für Silbe lesen. Die Umschrift folgt der offiziellen Romanisierung.</p>
        </div>
      )}

      {lesson.kind === 'build' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>Jetzt baust du selbst: Setz die Zeichen zu einem Block zusammen – oder zerleg einen Block in seine Teile.</p>
          <Blocks items={[['ㅎ', 'ㅏ', 'ㄴ'], ['ㄱ', 'ㅡ', 'ㄹ'], ['ㅂ', 'ㅗ', 'ㅁ']]} note="Anlaut + Vokal (+ Schlusskonsonant unten) = ein Block" />
          <p className="text-stone-600 dark:text-rose-100/70">Achtung: Die falschen Antworten unterscheiden sich immer nur in einem Teil.</p>
        </div>
      )}

      {lesson.kind === 'meaning' && (
        <div className="card space-y-3 p-5 text-sm leading-relaxed">
          <p>
            Lesen kannst du schon – jetzt geht es darum, was die Wörter <b>bedeuten</b>. Meist siehst du das koreanische Wort, manchmal die deutsche Bedeutung.
          </p>
          <Tips lesson={lesson} />
        </div>
      )}

      {lesson.kind === 'spell' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>
            Jetzt schreibst du selbst: Du siehst, was ein Wort bedeutet, und ziehst seine Silben auf die richtigen Plätze oder tippst sie an. Selbst zusammensetzen prägt sich viel
            besser ein als nur auswählen.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl" aria-hidden>
              💗
            </span>
            <span className="font-semibold">Ich liebe dich</span>
            <span className="text-stone-400">→</span>
            {['사', '랑', '해'].map((s) => (
              <span key={s} className="ko rounded-xl bg-white px-3 py-1.5 text-2xl font-bold shadow-sm dark:bg-white/10">
                {s}
              </span>
            ))}
          </div>
          <Tips lesson={lesson} />
          <p className="text-stone-600 dark:text-rose-100/70">Kacheln ziehst du auf einen beliebigen Platz. Tasten 1–9 setzen eine Kachel, die Rücktaste nimmt sie zurück, Enter prüft. Kommst du nicht weiter, hilft „💡 Tipp“ (T).</p>
        </div>
      )}

      {lesson.kind === 'sentences' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>Jetzt geht es um ganze Sätze, wie sie in Dramen fallen. Du siehst den deutschen Satz und bringst die koreanischen Wörter in die richtige Reihenfolge.</p>
          <p>
            Merkhilfe: Im Koreanischen steht das <b>Verb fast immer am Ende</b>. Aus „Ich mag dich“ wird „Ich dich mag“:{' '}
            <button type="button" onClick={() => speakKorean('나는 너를 좋아해')} className="ko rounded-lg bg-rose-50 px-2 py-0.5 font-bold text-pink-700 dark:bg-white/5 dark:text-pink-300">
              나는 너를 좋아해
            </button>
          </p>
          <p className="text-stone-600 dark:text-rose-100/70">
            Nach jedem Satz siehst du jedes Wort mit seiner Bedeutung{voice ? ' und kannst es dir anhören' : ''}.
            {lesson.distractors > 0 && ' Achtung: Hier ist immer ein Wort zu viel dabei.'}
          </p>
          <Tips lesson={lesson} />
        </div>
      )}

      {lesson.kind === 'meaning' && (
        <p className="text-sm text-stone-600 dark:text-rose-100/70">
          In jeder Runde wechseln sich die Aufgaben ab: auswählen, Silben antippen und eine Runde Paare finden.
        </p>
      )}

      {lesson.kind === 'listen' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>
            Jetzt trainierst du dein <b>Gehör</b>. Manche koreanischen Laute klingen für deutsche Ohren fast gleich – zum Beispiel gibt es drei Arten von k: weich, mit Hauch und
            angespannt. Du hörst eine Silbe und wählst, welche es war.
          </p>
          <div className="flex flex-wrap gap-2">
            {CONTRASTS.slice(0, 3).map((c) => (
              <span key={c.syllables.join('')} className="flex gap-1 rounded-xl bg-rose-50 p-1 dark:bg-white/5">
                {c.syllables.map((s) => (
                  <button key={s} type="button" onClick={() => speakKorean(s)} className="ko rounded-lg px-2 py-1 text-xl font-bold text-pink-700 hover:bg-white dark:text-pink-300 dark:hover:bg-white/10">
                    {s}
                  </button>
                ))}
              </span>
            ))}
          </div>
          <p className="text-stone-600 dark:text-rose-100/70">Tipp: Mit 🐢 hörst du jede Silbe langsamer. Taste R spielt nochmal ab, L langsam.</p>
        </div>
      )}

      {lesson.kind === 'listenWords' && (
        <div className="card space-y-2 p-5 text-sm leading-relaxed">
          <p>
            Diese Wörter kennst du schon vom Lesen – jetzt erkennst du sie <b>nur am Klang</b>, so wie in einer echten Folge. Manchmal wählst du die Schrift, manchmal die
            Bedeutung, und beim <b>Diktat</b> setzt du das gehörte Wort selbst aus Silben zusammen.
          </p>
          <Tips lesson={lesson} />
          <p className="text-stone-600 dark:text-rose-100/70">Taste R spielt nochmal ab, L langsam. Erst nach der Antwort siehst du das Wort.</p>
        </div>
      )}

      {lesson.kind === 'cloze' && (
        <div className="card space-y-2 p-5 text-sm leading-relaxed">
          <p>
            In jedem Satz fehlt ein Wort. Lies den Satz, schau auf die deutsche Bedeutung und wähle das passende Wort. So übst du, Wörter <b>im Zusammenhang</b> zu verstehen.
          </p>
          <Tips lesson={lesson} />
          <p className="text-stone-600 dark:text-rose-100/70">Achte auf die Wortstellung: Das Verb steht fast immer am Ende.</p>
        </div>
      )}

      {lesson.kind === 'dialog' && (
        <div className="card space-y-2 p-5 text-sm leading-relaxed">
          <p>
            Jemand spricht dich an – was antwortest du? Du hörst und liest einen Satz und wählst die passende Antwort. Danach hörst du die Antwort mit einer zweiten Stimme, wie
            in einem echten Gespräch.
          </p>
          <Tips lesson={lesson} />
          <p className="text-stone-600 dark:text-rose-100/70">Sprich die Antwort ruhig laut mit – so bleibt sie besser hängen.</p>
        </div>
      )}

      {lesson.kind === 'speak' && (
        <div className="card space-y-2 p-5 text-sm leading-relaxed">
          <p>
            <b>Nachsprechen</b> (Shadowing) ist eine der wirksamsten Methoden für eine gute Aussprache: Du hörst die Vorlage, sprichst sie nach und vergleichst deine Aufnahme mit
            dem Original – auch als Lautstärkekurve.
          </p>
          <p>Danach bewertest du dich selbst: Wie die Vorlage, fast, oder nochmal üben. Ehrlich bewerten lohnt sich – Wackelkandidaten kommen dann öfter dran.</p>
          <p className="text-stone-600 dark:text-rose-100/70">
            Deine Aufnahmen bleiben nur im Arbeitsspeicher und werden nicht gespeichert. Ohne Mikrofon sprichst du einfach laut nach und bewertest dich selbst.
          </p>
        </div>
      )}

      {lesson.kind === 'grammar' && (
        <>
          <div className="card space-y-2 p-5 text-sm leading-relaxed">
            <Tips lesson={lesson} />
          </div>
          <GrammarLab key={lesson.id} topic={lesson.topic} />
        </>
      )}

      {cards.length > 0 && lesson.kind !== 'letters' && (
        <div className="card space-y-3 p-5">
          <div className="text-sm font-semibold">
            Alle {cards.length} {CARD_NOUN[lesson.kind] ?? 'Wörter'} auf einen Blick
            {voice && <span className="font-normal text-stone-500 dark:text-rose-100/60"> – tippe eins an, um es zu hören</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            {cards.map((c) => (
              <button key={c.key} type="button" onClick={() => speakKorean(c.say)} className="rounded-xl bg-rose-50 px-3 py-2 text-left transition hover:bg-rose-100 dark:bg-white/5 dark:hover:bg-white/10">
                <span className="ko block text-lg font-bold text-pink-700 dark:text-pink-300">
                  {c.emoji && <span className="mr-1 font-sans" aria-hidden>{c.emoji}</span>}
                  {c.ko}
                </span>
                <span className="block text-xs text-stone-600 dark:text-rose-100/70">{[c.rom, c.de].filter(Boolean).join(' · ')}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {mustLearn ? (
          <>
            <button type="button" className="btn-primary" onClick={onLearn} autoFocus>
              📇 Erst lernen – {cards.length} Karten
            </button>
            <span className="text-xs text-stone-500 dark:text-rose-100/60">Danach kommen {ROUND_SIZE} Fragen dazu.</span>
          </>
        ) : (
          <>
            <button type="button" className="btn-primary" onClick={onStart} autoFocus>
              Los geht's – {ROUND_SIZE} Fragen
            </button>
            {cards.length > 0 && (
              <button type="button" className="btn-outline" onClick={onLearn}>
                📇 Lernkarten wiederholen
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Zeichen zum Antippen und Anhören */
function Chars({ chars }: { chars: string }) {
  return (
    <span className="flex gap-1">
      {[...chars].map((c) => (
        <button key={c} type="button" onClick={() => speakKorean(letter(c)!.say)} className="ko text-2xl font-bold text-pink-700 dark:text-pink-300" title={letter(c)!.rom}>
          {c}
        </button>
      ))}
    </span>
  )
}

/** Zeigt Ableitungen wie ㄱ → ㅋ, jeweils zum Anhören */
function Steps({ steps }: { steps: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {steps.map(([a, b]) => (
        <span key={a + b} className="flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1 dark:bg-white/5">
          <Chars chars={a} />
          <span className="text-stone-400" aria-hidden>
            →
          </span>
          <Chars chars={b} />
        </span>
      ))}
    </div>
  )
}

/** Zeigt, wie Zeichen zu einem Block werden: ㄱ + ㅏ = 가 */
function Blocks({ items, note }: { items: [string, string, string?][]; note: string }) {
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {items.map(([i, v, f]) => (
          <button
            key={i + v + (f ?? '')}
            type="button"
            onClick={() => speakKorean(compose(i, v, f))}
            className="ko rounded-xl bg-rose-50 px-3 py-2 text-lg dark:bg-white/5"
          >
            {[i, v, f].filter(Boolean).join(' + ')} = <b className="text-2xl text-pink-700 dark:text-pink-300">{compose(i, v, f)}</b>
          </button>
        ))}
      </div>
      <div className="mt-1 text-xs text-stone-500 dark:text-rose-100/60">{note}</div>
    </div>
  )
}
