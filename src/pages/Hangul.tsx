import { useEffect, useMemo, useRef, useState } from 'react'
import { saveSettings, updateHangul, useDramas, useHangulProgress, useSettings } from '../db/repo'
import {
  DAILY_GOAL,
  answerText,
  dueCount,
  pointsFor,
  requeue,
  KNOWN_LEVEL,
  LESSONS,
  LETTERS,
  PASS_SCORE,
  PERFECT_BONUS,
  ROUND_SIZE,
  compose,
  finishPractice,
  finishRound,
  isUnlocked,
  knownLetters,
  lessonGroup,
  lessonCards,
  letter,
  makeMix,
  makeRound,
  rankFor,
  recordAnswer,
  streak,
  titleCards,
  todayPoints,
  type HangulProgress,
  type Lesson,
  type Question,
} from '../lib/hangul'
import { setSpeechVoice, speakKorean, useSpeech } from '../lib/speech'
import { DEFAULT_SPEECH_VOICE, type SpeechVoice } from '../lib/clip'
import { cx, today } from '../lib/util'
import { confirmDialog } from '../components/Dialogs'
import ChoiceExercise from '../components/hangul/ChoiceExercise'
import { OrderExercise, TilesExercise } from '../components/hangul/ArrangeExercise'
import PairsExercise from '../components/hangul/PairsExercise'
import LearnCards from '../components/hangul/LearnCards'

/** lesson: null = Tagesmix */
type View =
  | { name: 'overview' }
  | { name: 'intro'; lesson: Lesson }
  | { name: 'learn'; lesson: Lesson }
  | { name: 'quiz'; lesson: Lesson | null; round: number }
  | { name: 'done'; lesson: Lesson | null; result: RoundResult }

interface RoundResult {
  score: number
  total: number
  passedNow: boolean
  /** Herzen vor und nach der Runde */
  pointsBefore: number
  pointsAfter: number
}

type LibraryTitle = { title: string; originalTitle?: string }
const NO_DRAMAS: LibraryTitle[] = []
let roundSeq = 0

const PREVIEW: Record<string, string> = {
  silben1: '가 너 도 루',
  batchim: '간 공 밥 일',
  woerter: '사랑해',
  titel: '도깨비',
  bauen: 'ㄱ+ㅏ+ㄴ = 간',
  bedeutung: '사랑해 = ?',
  hoeflich: '안녕하세요',
  essen: '떡볶이 김밥',
  gefuehle: '설레 행복해',
  zahlen: '하나 둘 셋',
  antippen: '사 + 랑 + 해',
  saetze1: '나는 너를 좋아해',
  saetze2: '왜 전화 안 받아?',
}
const preview = (l: Lesson) => (l.kind === 'letters' ? [...l.letters].join(' ') : PREVIEW[l.id] ?? '')

export default function Hangul() {
  const progress = useHangulProgress()
  const dramas = useDramas()
  // Gespeicherte Stimme für alle Aufnahmen auf dieser Seite
  const koVoice = useSettings().koVoice
  useEffect(() => void setSpeechVoice(koVoice), [koVoice])
  const [view, setView] = useState<View>({ name: 'overview' })
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view.name])
  const startQuiz = (lesson: Lesson | null) => setView({ name: 'quiz', lesson, round: ++roundSeq })

  if (view.name === 'intro')
    return (
      <Intro
        lesson={view.lesson}
        library={dramas ?? NO_DRAMAS}
        practiced={progress.best[view.lesson.id] !== undefined}
        onLearn={() => setView({ name: 'learn', lesson: view.lesson })}
        onStart={() => startQuiz(view.lesson)}
        onBack={() => setView({ name: 'overview' })}
      />
    )
  if (view.name === 'learn')
    return (
      <LearnCards
        title={view.lesson.title}
        cards={lessonCards(view.lesson, dramas ?? NO_DRAMAS)}
        onDone={() => startQuiz(view.lesson)}
        onBack={() => setView({ name: 'intro', lesson: view.lesson })}
      />
    )
  if (view.name === 'quiz')
    // Erst starten, wenn die Bibliothek geladen ist (Titel-Stufe)
    return dramas ? (
      <Quiz
        key={view.round}
        lesson={view.lesson}
        progress={progress}
        library={dramas}
        onCancel={() => setView({ name: 'overview' })}
        onDone={(result) => setView({ name: 'done', lesson: view.lesson, result })}
      />
    ) : null
  if (view.name === 'done') {
    const next = view.lesson ? nextLesson(view.lesson, progress) : undefined
    return (
      <Done
        result={view.result}
        mix={!view.lesson}
        next={next}
        onAgain={() => startQuiz(view.lesson)}
        onNext={(l) => setView({ name: 'intro', lesson: l })}
        onOverview={() => setView({ name: 'overview' })}
      />
    )
  }
  return <Overview progress={progress} library={dramas ?? NO_DRAMAS} onOpen={(lesson) => setView({ name: 'intro', lesson })} onMix={() => startQuiz(null)} />
}

/** Die nächste freie, noch nicht bestandene Stufe nach dieser (sonst die direkt folgende, falls frei) */
function nextLesson(lesson: Lesson, p: HangulProgress): Lesson | undefined {
  const after = LESSONS.slice(LESSONS.indexOf(lesson) + 1).filter((l) => isUnlocked(l, p))
  return after.find((l) => (p.best[l.id] ?? 0) < PASS_SCORE) ?? after[0]
}

// ---------- Übersicht ----------

const GROUPS = [
  ['read', 'Hangul lesen', ''],
  ['understand', 'Wörter verstehen', 'Wird frei, sobald du die Stufe „Drama-Wörter“ geschafft hast.'],
  ['drama', 'Dramen verstehen', 'Ganze Sätze aus Dramen – wird frei, sobald du „Was heißt das?“ geschafft hast.'],
] as const

function Overview({
  progress,
  library,
  onOpen,
  onMix,
}: {
  progress: HangulProgress
  library: LibraryTitle[]
  onOpen: (l: Lesson) => void
  onMix: () => void
}) {
  const speech = useSpeech()
  const ownTitles = useMemo(() => titleCards(library).own.length, [library])
  const days = streak(progress.days, today())
  const known = knownLetters(progress)
  const points = progress.points ?? 0
  const { rank, next: nextRank, progress: rankProgress } = rankFor(points)
  const dayPoints = todayPoints(progress, today())
  const canMix = Object.keys(progress.items).length > 0
  const due = useMemo(() => dueCount(progress, today(), library), [progress, library])
  const [selected, setSelected] = useState<string | null>(null)
  const sel = selected ? letter(selected) : undefined
  const allPassed = LESSONS.every((l) => (progress.best[l.id] ?? 0) >= PASS_SCORE)

  const unlockAll = async () => {
    const ok = await confirmDialog('Alle Stufen freischalten? Dein bisheriger Lernstand bleibt erhalten.', { confirmLabel: 'Freischalten' })
    if (ok) await updateHangul((p) => ({ ...p, unlockAll: true }))
  }

  return (
    <div className="space-y-6">
      <section className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
        <div className="ko grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-pink-500 to-purple-500 text-4xl font-bold text-white shadow">한글</div>
        <div className="flex-1 space-y-1">
          <h1 className="h-display text-2xl font-bold">Koreanisch lernen</h1>
          <p className="text-sm text-stone-600 dark:text-rose-100/70">
            Erst Hangul lesen (nur 24 Grundzeichen), dann verstehen, was in deinen Dramen gesagt wird. Zehn Fragen pro Runde, jede richtige Antwort bringt ein 💗.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="chip">{days > 0 ? `🔥 ${days} ${days === 1 ? 'Tag' : 'Tage'} in Folge` : '🔥 Heute schon geübt?'}</span>
            <span className="chip">
              ✅ {known} von {LETTERS.length} Zeichen sicher
            </span>
          </div>
        </div>
        {speech.audio && <VoicePicker />}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center gap-4 p-4">
          <span className="text-4xl" aria-hidden>
            {rank.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">
                {rank.name} <span className="ko font-normal text-stone-500 dark:text-rose-100/60">{rank.ko}</span>
              </span>
              <span className="text-sm font-bold text-pink-700 tabular-nums dark:text-pink-300">{points} 💗</span>
            </div>
            <Bar value={rankProgress} className="from-pink-500 to-purple-500" />
            <div className="mt-1 text-xs text-stone-500 dark:text-rose-100/60">
              {nextRank ? `Noch ${nextRank.min - points} 💗 bis ${nextRank.emoji} ${nextRank.name}` : 'Höchster Rang erreicht – 대박!'}
            </div>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-4">
          <span className="text-4xl" aria-hidden>
            {dayPoints >= DAILY_GOAL ? '🏆' : '🎯'}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">Tagesziel</span>
              <span className="text-sm font-bold tabular-nums">
                {Math.min(dayPoints, DAILY_GOAL)}/{DAILY_GOAL} 💗
              </span>
            </div>
            <Bar value={dayPoints / DAILY_GOAL} className="from-amber-400 to-emerald-500" />
            <div className="mt-1 text-xs text-stone-500 dark:text-rose-100/60">
              {dayPoints >= DAILY_GOAL ? 'Geschafft! Bis morgen – 잘 했어!' : dayPoints > 0 ? 'Gut angefangen – noch eine Runde?' : 'Etwa zwei Runden, dann ist es geschafft.'}
            </div>
          </div>
        </div>
      </section>

      {canMix && (
        <button
          type="button"
          onClick={onMix}
          className="card flex w-full items-center gap-4 border-pink-200 bg-gradient-to-r from-pink-50 to-purple-50 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md dark:border-pink-500/30 dark:from-pink-500/10 dark:to-purple-500/10"
        >
          <span className="text-3xl" aria-hidden>
            {due > 0 ? '🔁' : '🎉'}
          </span>
          <span className="flex-1">
            <span className="block font-bold">{due > 0 ? `Heute dran: ${due} ${due === 1 ? 'Wiederholung' : 'Wiederholungen'}` : 'Alles wiederholt!'}</span>
            <span className="block text-sm text-stone-600 dark:text-rose-100/70">
              {due > 0
                ? 'Was du gerade zu vergessen beginnst, kommt jetzt dran. Wer kurz vor dem Vergessen wiederholt, behält am längsten.'
                : 'Für heute ist nichts fällig. Lust auf eine freie Runde mit deinen Wackelkandidaten?'}
            </span>
          </span>
          <span className="btn-primary pointer-events-none">{due > 0 ? 'Wiederholen' : 'Üben'}</span>
        </button>
      )}

      {GROUPS.map(([group, heading, note]) => (
        <section key={group}>
          <h2 className="h-display mb-3 text-lg font-bold">{heading}</h2>
          {note && !LESSONS.some((l) => lessonGroup(l) === group && isUnlocked(l, progress)) && (
            <p className="-mt-2 mb-3 text-sm text-stone-500 dark:text-rose-100/60">{note}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LESSONS.filter((l) => lessonGroup(l) === group).map((l, i) => {
            const open = isUnlocked(l, progress)
            const best = progress.best[l.id]
            const passed = (best ?? 0) >= PASS_SCORE
            return (
              <button
                key={l.id}
                type="button"
                disabled={!open}
                onClick={() => onOpen(l)}
                className={cx(
                  'card flex items-center gap-4 p-4 text-left transition',
                  open ? 'hover:-translate-y-0.5 hover:shadow-md' : 'opacity-55',
                  passed && 'border-emerald-200 dark:border-emerald-500/30',
                )}
                title={open ? undefined : 'Erst die vorige Stufe mit mindestens 8 von 10 schaffen'}
              >
                <span
                  className={cx(
                    'grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-extrabold',
                    passed ? 'bg-emerald-500 text-white' : open ? 'bg-pink-600 text-white' : 'bg-stone-200 text-stone-500 dark:bg-white/10 dark:text-stone-400',
                  )}
                >
                  {passed ? '✓' : open ? i + 1 : '🔒'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{l.title}</span>
                  <span className="ko block truncate text-lg text-stone-500 dark:text-rose-100/70">{preview(l)}</span>
                </span>
                {best !== undefined && (
                  <span className="text-right text-xs font-bold text-stone-500 tabular-nums dark:text-rose-100/60">
                    Bestes
                    <br />
                    {best}/{ROUND_SIZE}
                  </span>
                )}
              </button>
            )
          })}
          </div>
        </section>
      ))}

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="h-display text-lg font-bold">Hangul-Tafel</h2>
          <p className="text-sm text-stone-500 dark:text-rose-100/70">Grün = sicher (mehrmals hintereinander richtig). Tippe ein Zeichen an für Aussprache und Merkhilfe.</p>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
          {LETTERS.map((l) => {
            const level = progress.items[l.ch] ?? 0
            return (
              <button
                key={l.ch}
                type="button"
                onClick={() => {
                  setSelected(l.ch)
                  speakKorean(l.say)
                }}
                aria-label={`${l.ch}: ${l.rom}`}
                className={cx(
                  'ko aspect-square rounded-xl text-2xl font-bold transition hover:scale-105',
                  level >= KNOWN_LEVEL
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                    : level > 0
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                      : 'bg-rose-50 text-stone-500 dark:bg-white/5 dark:text-rose-100/60',
                  selected === l.ch && 'ring-2 ring-pink-500',
                )}
              >
                {l.ch}
              </button>
            )
          })}
        </div>
        {sel && (
          <div className="flex items-center gap-4 rounded-xl bg-rose-50 p-3 dark:bg-white/5" aria-live="polite">
            <span className="ko text-4xl font-bold">{sel.ch}</span>
            <div className="text-sm">
              <div className="font-extrabold">{sel.rom}</div>
              <div className="text-stone-600 dark:text-rose-100/70">{sel.hint}</div>
            </div>
          </div>
        )}
        {!speech.voice && ownTitles > 0 && (
          <p className="text-xs text-stone-500 dark:text-rose-100/60">
            🔈 Alle Zeichen, Wörter und Sätze sind eingesprochen. Optional: Damit K-Love auch die koreanischen Titel deiner eigenen Dramen vorliest, kannst du in Windows die
            koreanische Stimme hinzufügen (Einstellungen → Zeit und Sprache → Sprache und Region → Koreanisch mit „Text-in-Sprache“).
          </p>
        )}
      </section>

      {!progress.unlockAll && !allPassed && (
        <div className="text-center">
          <button type="button" className="btn-ghost text-xs" onClick={unlockAll}>
            Ich kann schon etwas Hangul – alle Stufen freischalten
          </button>
        </div>
      )}
    </div>
  )
}

const VOICE_OPTIONS = [
  { id: 'w', label: 'Weiblich', icon: '👩' },
  { id: 'm', label: 'Männlich', icon: '👨' },
] as const

/** Stimme der Aussprache wählen – mit kurzer Hörprobe */
function VoicePicker() {
  const current = useSettings().koVoice ?? DEFAULT_SPEECH_VOICE
  const choose = (v: SpeechVoice) => {
    void saveSettings({ koVoice: v })
    // Hörprobe erst, wenn die Aufnahmen der neuen Stimme bekannt sind
    void setSpeechVoice(v).then(() => speakKorean('안녕하세요'))
  }
  return (
    <div className="shrink-0 space-y-1 sm:text-right">
      <div className="text-xs font-semibold text-stone-500 dark:text-rose-100/60">🔊 Stimme</div>
      <div className="inline-flex rounded-full bg-rose-100 p-1 dark:bg-white/10" role="radiogroup" aria-label="Stimme der Aussprache">
        {VOICE_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={current === o.id}
            onClick={() => choose(o.id)}
            className={cx(
              'rounded-full px-3 py-1 text-sm font-semibold transition',
              current === o.id ? 'bg-white text-pink-700 shadow-sm dark:bg-pink-600 dark:text-white' : 'text-stone-600 hover:text-pink-700 dark:text-rose-100/70',
            )}
          >
            <span aria-hidden>{o.icon}</span> {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Bar({ value, className }: { value: number; className: string }) {
  return (
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-rose-100 dark:bg-white/10">
      <div
        className={cx('h-full rounded-full bg-gradient-to-r transition-all duration-700', className)}
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  )
}

// ---------- Einführung vor der Runde ----------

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
    'Damit zählt man Dinge, sagt sein Alter und die Uhrzeit (die Stunden). Für Geld, Datum und Minuten gibt es ein zweites System, das später kommt.',
    'Geh die Karten in Ruhe durch und zähl laut mit – die Merkhilfen helfen bei den Zahlen, die sich ähnlich anhören.',
  ],
  antippen: ['Du kennst diese Wörter vom Lesen. Jetzt schreibst du sie selbst – geh sie vorher noch einmal durch und achte darauf, welche Silben dazugehören.'],
}

function Intro({
  lesson,
  library,
  practiced,
  onLearn,
  onStart,
  onBack,
}: {
  lesson: Lesson
  library: LibraryTitle[]
  /** Stufe wurde schon geübt – dann darf man direkt starten */
  practiced: boolean
  onLearn: () => void
  onStart: () => void
  onBack: () => void
}) {
  const voice = useSpeech().any
  const ownTitles = useMemo(() => titleCards(library).own.length, [library])
  const cards = useMemo(() => lessonCards(lesson, library), [lesson, library])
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
          <p className="text-stone-600 dark:text-rose-100/70">Neu sind auch die behauchten Konsonanten und die Vokale mit j aus den letzten beiden Stufen.</p>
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
          {LESSON_TIPS[lesson.id]?.map((t) => (
            <p key={t} className="text-stone-700 dark:text-rose-100/80">
              {t}
            </p>
          ))}
        </div>
      )}

      {lesson.kind === 'spell' && (
        <div className="card space-y-4 p-5 text-sm leading-relaxed">
          <p>
            Jetzt schreibst du selbst: Du siehst, was ein Wort bedeutet, und tippst seine Silben in der richtigen Reihenfolge an. Selbst zusammensetzen prägt sich viel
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
          {LESSON_TIPS[lesson.id]?.map((t) => (
            <p key={t} className="text-stone-700 dark:text-rose-100/80">
              {t}
            </p>
          ))}
          <p className="text-stone-600 dark:text-rose-100/70">Tasten 1–9 setzen eine Kachel, die Rücktaste nimmt sie zurück, Enter prüft.</p>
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
        </div>
      )}

      {lesson.kind === 'meaning' && (
        <p className="text-sm text-stone-600 dark:text-rose-100/70">
          In jeder Runde wechseln sich die Aufgaben ab: auswählen, Silben antippen und eine Runde Paare finden.
        </p>
      )}

      {lesson.kind === 'titles' && (
        <div className="card space-y-2 p-5 text-sm leading-relaxed">
          <p>Erkennst du das Drama am koreanischen Titel?</p>
          <p className="text-stone-600 dark:text-rose-100/70">
            {ownTitles > 0
              ? `${ownTitles} ${ownTitles === 1 ? 'Drama' : 'Dramen'} aus deiner Bibliothek ${ownTitles === 1 ? 'hat' : 'haben'} einen koreanischen Originaltitel – die kommen bevorzugt dran, dazu bekannte Klassiker.`
              : 'In deiner Bibliothek hat noch kein Drama einen koreanischen Originaltitel – darum kommen bekannte Klassiker dran. Trag beim Bearbeiten den Originaltitel ein, dann übst du mit deinen eigenen Dramen.'}
          </p>
        </div>
      )}

      {cards.length > 0 && lesson.kind !== 'letters' && (
        <div className="card space-y-3 p-5">
          <div className="text-sm font-semibold">
            Alle {cards.length} {lesson.kind === 'sentences' ? 'Sätze' : lesson.kind === 'titles' ? 'Titel' : 'Wörter'} auf einen Blick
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

// ---------- Fragerunde ----------

const PRAISE = ['Richtig!', '잘 했어! Gut gemacht!', 'Genau!', '좋아! Super!', 'Stimmt!', '대박!']

function Quiz({
  lesson,
  progress,
  library,
  onCancel,
  onDone,
}: {
  lesson: Lesson | null
  progress: HangulProgress
  library: LibraryTitle[]
  onCancel: () => void
  onDone: (result: RoundResult) => void
}) {
  const speech = useSpeech()
  // Die Runde wird einmal erzeugt; der Lernstand ändert sich währenddessen
  const [queue, setQueue] = useState<Question[]>(() =>
    lesson ? makeRound(lesson, progress, Math.random, library) : makeMix(progress, Math.random, library, today()),
  )
  const originalLength = useRef(queue.length)
  const startBest = useRef(lesson ? (progress.best[lesson.id] ?? 0) : 0)
  const startPoints = useRef(progress.points ?? 0)
  const earned = useRef(0)
  const [index, setIndex] = useState(0)
  const [outcome, setOutcome] = useState<{ ok: boolean; points: number; missed: number } | null>(null)
  const [results, setResults] = useState<boolean[]>([])
  const q = queue[index]
  const answered = outcome !== null
  const isRetry = index >= originalLength.current

  const next = () => {
    if (index + 1 < queue.length) {
      setIndex(index + 1)
      setOutcome(null)
      return
    }
    // Gewertet wird nur der erste Versuch jeder Frage
    const total = originalLength.current
    const score = results.slice(0, total).filter(Boolean).length
    const perfect = total > 0 && score === total
    void updateHangul((p) => (lesson ? finishRound(p, lesson.id, score, today()) : finishPractice(p, score, total, today())))
    onDone({
      score,
      total,
      passedNow: !!lesson && score >= PASS_SCORE && startBest.current < PASS_SCORE,
      pointsBefore: startPoints.current,
      pointsAfter: startPoints.current + earned.current + (perfect ? PERFECT_BONUS : 0),
    })
  }

  const answer = (ok: boolean, itemResults?: { itemId: string; ok: boolean }[]) => {
    if (answered) return
    const day = today()
    let points: number
    if (itemResults) {
      points = itemResults.filter((r) => r.ok).length
      void updateHangul((p) => itemResults.reduce((acc, r) => recordAnswer(acc, r.itemId, r.ok, day), p))
    } else {
      points = ok ? pointsFor(q) : 0
      void updateHangul((p) => recordAnswer(p, q.itemId, ok, day, pointsFor(q)))
    }
    earned.current += points
    setOutcome({ ok, points, missed: itemResults ? itemResults.filter((r) => !r.ok).length : 0 })
    setResults((r) => [...r, ok])
    // Fehler nochmal: am Ende der Runde ein zweites Mal
    if (!ok) setQueue((cur) => requeue(cur, index, originalLength.current))
    if (q.say && q.type !== 'pairs') speakKorean(q.say)
  }

  // Die Rückmeldung bleibt stehen, bis man selbst weitergeht (Weiter oder Enter) – auch bei richtigen Antworten
  const nextRef = useRef(next)
  nextRef.current = next

  // Enter = weiter, Esc = abbrechen (die Übungen haben eigene Tasten)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('[aria-modal="true"]')) return
      if (e.key === 'Enter' && answered) {
        e.preventDefault()
        nextRef.current()
      } else if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!q) return null
  // Richtige Antworten in Folge (für die Combo-Anzeige)
  let combo = 0
  for (let i = results.length - 1; i >= 0 && results[i]; i--) combo++

  const header = (
    <>
      {(isRetry || !lesson) && <span className="chip absolute top-3 left-3 text-xs">{isRetry ? '🔁 Nochmal' : '🔁 Wiederholung'}</span>}
      {combo >= 3 && (
        <span key={combo} className="chip animate-pop absolute top-3 right-3 font-bold text-orange-600 dark:text-orange-300">
          🔥 {combo}er-Combo
        </span>
      )}
    </>
  )
  const props = { header, answered, onAnswer: answer }
  const solution = answerText(q)

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button type="button" className="btn-ghost -ml-3" onClick={onCancel} title="Abbrechen (Esc)">
          ✕
        </button>
        <div className="flex flex-1 gap-1" aria-label={`Frage ${index + 1} von ${queue.length}`}>
          {queue.map((_, i) => (
            <span
              key={i}
              className={cx(
                'h-2 flex-1 rounded-full',
                results[i] === true ? 'bg-emerald-500' : results[i] === false ? 'bg-rose-500' : i === index ? 'bg-pink-300 dark:bg-pink-500/50' : 'bg-rose-100 dark:bg-white/10',
                i >= originalLength.current && results[i] === undefined && i !== index && 'bg-amber-200 dark:bg-amber-500/30',
              )}
            />
          ))}
        </div>
        <span className="text-sm font-bold text-stone-500 tabular-nums dark:text-rose-100/60">
          {index + 1}/{queue.length}
        </span>
      </div>

      {q.type === 'choice' && <ChoiceExercise key={index} q={q} {...props} />}
      {q.type === 'tiles' && <TilesExercise key={index} q={q} {...props} />}
      {q.type === 'order' && <OrderExercise key={index} q={q} {...props} />}
      {q.type === 'pairs' && <PairsExercise key={index} q={q} {...props} />}

      {outcome && (
        <div className={cx('card flex items-center gap-3 p-4', outcome.ok ? 'border-emerald-200 dark:border-emerald-500/30' : 'border-rose-200 dark:border-rose-500/30')} aria-live="polite">
          <span className={cx('text-2xl', outcome.ok && 'animate-pop')} aria-hidden>
            {outcome.ok ? '💗' : '💡'}
          </span>
          <div className="flex-1 text-sm">
            <div className="font-bold">
              {outcome.ok
                ? `${PRAISE[index % PRAISE.length]} +${outcome.points} 💗`
                : q.type === 'pairs'
                  ? `Alle gefunden! ${outcome.missed === 1 ? 'Ein Wort üben' : `${outcome.missed} Wörter üben`} wir bald nochmal.${outcome.points ? ` +${outcome.points} 💗` : ''}`
                  : `Richtig wäre: ${solution}`}
            </div>
            {q.explain && <div className="ko text-stone-600 dark:text-rose-100/70">{q.explain}</div>}
            {!outcome.ok && !isRetry && q.type !== 'pairs' && <div className="text-xs text-stone-500 dark:text-rose-100/60">Kein Problem – die Frage kommt am Ende der Runde nochmal.</div>}
          </div>
          {q.say && speech.canSpeak(q.say) && (
            <button type="button" className="btn-ghost text-lg" onClick={() => speakKorean(q.say!)} aria-label="Nochmal anhören">
              🔊
            </button>
          )}
          <button type="button" className="btn-primary" onClick={next} autoFocus>
            Weiter
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- Ergebnis ----------

function Done({
  result,
  mix,
  next,
  onAgain,
  onNext,
  onOverview,
}: {
  result: RoundResult
  mix: boolean
  next?: Lesson
  onAgain: () => void
  onNext: (l: Lesson) => void
  onOverview: () => void
}) {
  const { score, total, passedNow } = result
  // Im Tagesmix gibt es nichts freizuschalten
  const passed = mix || score >= PASS_SCORE
  const earned = result.pointsAfter - result.pointsBefore
  const rankBefore = rankFor(result.pointsBefore).rank
  const rankAfter = rankFor(result.pointsAfter).rank
  const ratio = total ? score / total : 0
  const hearts = Math.round(ratio * 5)
  const msg =
    score === total
      ? 'Perfekt! 대박! 🎉'
      : ratio >= 0.8
        ? 'Super gemacht! 화이팅!'
        : ratio >= 0.5
          ? 'Gut dabei – noch eine Runde, dann sitzt es.'
          : 'Aller Anfang ist schwer. Schau dir alles nochmal in Ruhe an.'
  return (
    <div className="mx-auto max-w-md">
      <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
        <div className="text-5xl tabular-nums">
          <b>{score}</b>
          <span className="text-2xl text-stone-400">/{total}</span>
        </div>
        <div className="text-2xl" aria-hidden>
          {'♥'.repeat(hearts)}
          <span className="text-rose-200 dark:text-white/15">{'♥'.repeat(5 - hearts)}</span>
        </div>
        <p className="ko font-semibold">{msg}</p>
        {earned > 0 && (
          <p className="chip animate-pop font-bold">
            +{earned} 💗{score === total ? ` (inkl. ${PERFECT_BONUS} Perfekt-Bonus)` : ''}
          </p>
        )}
        {rankAfter !== rankBefore && (
          <p className="animate-pop rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 px-4 py-2 font-bold text-white shadow">
            {rankAfter.emoji} Aufgestiegen: {rankAfter.name} <span className="ko font-normal">{rankAfter.ko}</span>
          </p>
        )}
        {passedNow && next && <p className="chip">🔓 Neu freigeschaltet: {next.title}</p>}
        {!passed && <p className="text-sm text-stone-500 dark:text-rose-100/70">Ab {PASS_SCORE} richtigen Antworten wird die nächste Stufe frei.</p>}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {!mix && passed && next ? (
            <button type="button" className="btn-primary" onClick={() => onNext(next)} autoFocus>
              Weiter: {next.title}
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={onAgain} autoFocus>
              Nochmal
            </button>
          )}
          {!mix && passed && next && (
            <button type="button" className="btn-outline" onClick={onAgain}>
              Nochmal
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onOverview}>
            Übersicht
          </button>
        </div>
      </div>
    </div>
  )
}
