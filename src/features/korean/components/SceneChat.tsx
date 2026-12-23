import { useEffect, useRef, useState } from 'react'
import { MAX_INPUT, MAX_TURNS, askKi, chatRequest, endingHints, goalsDone, hasLooseJamo, sceneCards, startTurn, userTurns, type ChatTurn } from '../logic/chat'
import type { ActivityResult } from '../logic/gamify'
import { eraseJamo, jamoForCode, typeJamo } from '../logic/hangulKeyboard'
import { kiError } from '../speech/ki'
import type { ChatLine, Scene } from '../content/koreanScenes'
import { playSfx } from '../speech/sfx'
import { speakAuto, stopSpeaking } from '../speech/speech'
import { cx } from '../../../shared/util'
import { GameHeader, GameOver, finishGame } from './Games'
import HangulKeyboard from './HangulKeyboard'
import LearnCards from './LearnCards'
import { ListenButtons } from './shared'

/** Eine Szene: erst Lernkarten (dabei startet die KI), dann das Gespräch, dann die Auswertung */
export default function SceneChat({ scene, onAgain, onBack, onSeason }: { scene: Scene; onAgain: () => void; onBack: () => void; onSeason: () => void }) {
  const [phase, setPhase] = useState<'learn' | 'chat' | 'done'>('learn')
  const [turns, setTurns] = useState<ChatTurn[]>(() => [startTurn(scene)])
  const [result, setResult] = useState<ActivityResult>()

  // Schon während der Lernkarten laden. Klappt es nicht, zeigt das Gespräch den Fehler.
  useEffect(() => {
    window.klove?.ki.vorbereiten(chatRequest(scene, [startTurn(scene)])).catch(() => {})
    return () => {
      void window.klove?.ki.abbrechen()
      stopSpeaking()
    }
  }, [scene])

  const done = goalsDone(scene, turns)
  const score = done.filter(Boolean).length

  if (phase === 'learn') return <LearnCards title={scene.title} cards={sceneCards(scene)} onDone={() => setPhase('chat')} onBack={onBack} doneLabel="Zum Gespräch" />
  if (phase === 'done') {
    const fixes = turns.flatMap((t) => (t.who === 'user' ? endingHints(t.ko) : [])).filter((h, i, all) => all.findIndex((x) => x.wrong === h.wrong) === i)
    return (
      <div className="space-y-3">
        <GameOver
          emoji={scene.emoji}
          title={score === scene.goals.length ? 'Alle Ziele geschafft!' : `${score} von ${scene.goals.length} Zielen geschafft`}
          text={`Du hast dich ${userTurns(turns) === 1 ? 'mit einer Nachricht' : `mit ${userTurns(turns)} Nachrichten`} durchgeschlagen.`}
          result={result}
          onAgain={onAgain}
          onBack={onBack}
          onSeason={onSeason}
        />
        <div className="card mx-auto max-w-md space-y-3 p-5">
          <Goals scene={scene} done={done} />
          {fixes.length > 0 && (
            <div className="space-y-1.5 border-t border-rose-100 pt-3 dark:border-white/10">
              <h2 className="text-sm font-bold">Diese Endungen lohnen sich nochmal</h2>
              {fixes.map((h) => (
                <Fix key={h.wrong} {...h} />
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }
  return (
    <Chat
      scene={scene}
      turns={turns}
      setTurns={setTurns}
      done={done}
      onBack={onBack}
      onFinish={() => {
        setPhase('done')
        void finishGame({ chats: 1, correct: score }, { chat: { id: scene.id, score } }).then(setResult)
      }}
    />
  )
}

function Goals({ scene, done }: { scene: Scene; done: boolean[] }) {
  return (
    <ul className="space-y-1 text-sm" aria-label="Ziele">
      {scene.goals.map((g, i) => (
        <li key={g.text} className={cx('flex items-center gap-2', done[i] && 'font-semibold text-emerald-700 dark:text-emerald-300')}>
          <span aria-hidden>{done[i] ? '✅' : '⬜'}</span>
          {g.text}
          {done[i] && <span className="sr-only"> (geschafft)</span>}
        </li>
      ))}
    </ul>
  )
}

function Fix({ wrong, right, why }: { wrong: string; right: string; why: string }) {
  return (
    <p className="text-sm">
      <span className="ko line-through opacity-60" lang="ko">
        {wrong}
      </span>{' '}
      →{' '}
      <span className="ko font-bold" lang="ko">
        {right}
      </span>
      <span className="block text-xs text-stone-600 dark:text-rose-100/70">{why}</span>
    </p>
  )
}

function Chat({
  scene,
  turns,
  setTurns,
  done,
  onBack,
  onFinish,
}: {
  scene: Scene
  turns: ChatTurn[]
  setTurns: (t: ChatTurn[]) => void
  done: boolean[]
  onBack: () => void
  onFinish: () => void
}) {
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')
  const [german, setGerman] = useState(false)
  const [keys, setKeys] = useState(true)
  const field = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLDivElement>(null)
  /** Laufende Anfrage; eine neue Zahl macht die alte ungültig */
  const run = useRef(0)
  const count = userTurns(turns)
  const all = done.every(Boolean)
  const full = count >= MAX_TURNS
  const doneCount = done.filter(Boolean).length
  const last = turns[turns.length - 1]

  useEffect(() => {
    speakAuto(scene.start.ko, { voice: scene.voice })
    // run ist ein Zähler, kein Element: Gerade der aktuelle Wert soll beim Verlassen weiterzählen
    // oxlint-disable-next-line react/exhaustive-deps
    return () => void run.current++
  }, [scene])
  useEffect(() => void end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), [turns.length, busy])
  useEffect(() => {
    if (doneCount) playSfx('correct')
  }, [doneCount])
  // Dauert es länger, sagen wir warum
  useEffect(() => {
    setSlow(false)
    if (!busy) return
    const t = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(t)
  }, [busy])

  const send = async (raw: string) => {
    const text = raw.normalize('NFC').trim()
    if (!text || busy || full) return
    const mine = ++run.current
    const before = turns
    const asked: ChatTurn[] = [...turns, { who: 'user', ko: text }]
    setTurns(asked)
    setInput('')
    setError('')
    setBusy(true)
    try {
      const reply = await askKi((a) => window.klove!.ki.antworten(a), scene, before, text, Math.floor(Math.random() * 1e6), () => mine !== run.current)
      if (mine !== run.current) return
      setTurns([...asked, reply])
      speakAuto(reply.ko, { voice: scene.voice })
    } catch (e) {
      if (mine !== run.current) return
      setTurns(before)
      setInput(text)
      setError(kiError(e))
    }
    setBusy(false)
    field.current?.focus()
  }
  const stop = () => {
    run.current++
    void window.klove?.ki.abbrechen()
    setInput(last.ko)
    setTurns(turns.slice(0, -1))
    setBusy(false)
  }

  /** Text vor dem Cursor ändern und den Cursor dahinter setzen */
  const edit = (change: (before: string) => string) => {
    const el = field.current
    const from = el?.selectionStart ?? input.length
    const to = el?.selectionEnd ?? input.length
    // Markiertes wird ersetzt; Löschen entfernt dann nur die Markierung
    const before = from !== to && change === eraseJamo ? input.slice(0, from) : change(input.slice(0, from))
    const next = before + input.slice(to)
    if (next.length > MAX_INPUT) return
    setInput(next)
    requestAnimationFrame(() => el?.setSelectionRange(before.length, before.length))
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    // Koreanische Windows-Tastatur setzt selbst zusammen
    if (german || e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'Backspace') {
      e.preventDefault()
      edit(eraseJamo)
      return
    }
    const jamo = /^[a-zäöüß]$/i.test(e.key) ? jamoForCode(e.code, e.shiftKey) : undefined
    if (jamo) {
      e.preventDefault()
      edit((b) => typeJamo(b, jamo))
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <GameHeader
        title={`${scene.emoji} ${scene.title}`}
        onBack={onBack}
        right={
          <span className="text-sm font-bold text-stone-500 tabular-nums dark:text-rose-100/60" title={`Nach ${MAX_TURNS} Nachrichten endet das Gespräch`}>
            {count}/{MAX_TURNS}
          </span>
        }
      />
      <div className="card p-4">
        <Goals scene={scene} done={done} />
      </div>

      <div className="space-y-3" role="log" aria-label="Gespräch">
        {turns.map((t, i) => (
          <Bubble key={i} turn={t} scene={scene} />
        ))}
        {busy && (
          <div className="card flex w-fit max-w-full items-center gap-3 px-4 py-3 text-sm text-stone-600 dark:text-rose-100/70">
            <span className="animate-pulse">{slow ? 'Die KI braucht auf diesem PC etwas länger. Beim ersten Mal dauert es am längsten …' : `${scene.who} schreibt …`}</span>
            <button type="button" className="btn-ghost shrink-0 px-2 py-1 text-xs" onClick={stop}>
              Anhalten
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="card border-red-300 p-3 text-sm text-red-700 dark:text-red-300" role="alert">
          Das hat nicht geklappt: {error} Deine Nachricht steht noch im Textfeld, du kannst sie erneut senden.
        </p>
      )}

      {!busy && (all || full) && (
        <div className="card animate-pop flex flex-wrap items-center gap-3 p-4">
          <span className="flex-1 font-bold">{all ? '🎉 Alle Ziele geschafft!' : `Das waren ${MAX_TURNS} Nachrichten.`}</span>
          <button type="button" className="btn-primary" onClick={onFinish}>
            Gespräch abschließen
          </button>
        </div>
      )}

      {!busy && !full && (
        <>
          {last.suggestions && <Suggestions key={turns.length} list={last.suggestions} onSend={send} />}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              void send(input)
            }}
          >
            <div className="flex gap-2">
              <input
                ref={field}
                className={cx('input min-w-0 flex-1 text-lg', !german && 'ko')}
                value={input}
                maxLength={MAX_INPUT}
                lang={german ? 'de' : 'ko'}
                spellCheck={false}
                autoComplete="off"
                aria-label="Deine Nachricht"
                placeholder={german ? 'Schreib auf Deutsch …' : 'Schreib auf Koreanisch …'}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
              />
              <button type="submit" className="btn-primary shrink-0" disabled={!input.trim() || (!german && hasLooseJamo(input))} title={!german && hasLooseJamo(input) ? 'Eine Silbe ist noch nicht fertig' : undefined}>
                Senden
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex rounded-full bg-rose-100 p-1 dark:bg-white/10" role="radiogroup" aria-label="Sprache deiner Nachricht">
                {[false, true].map((g) => (
                  <button
                    key={String(g)}
                    type="button"
                    role="radio"
                    aria-checked={german === g}
                    onClick={() => {
                      setGerman(g)
                      field.current?.focus()
                    }}
                    className={cx('rounded-full px-3 py-1 font-semibold transition', german === g ? 'bg-white text-pink-700 shadow-sm dark:bg-pink-600 dark:text-white' : 'text-stone-600 dark:text-rose-100/70')}
                  >
                    {g ? 'Deutsch' : '한글 Koreanisch'}
                  </button>
                ))}
              </div>
              {german ? (
                <span className="text-stone-600 dark:text-rose-100/70">Die KI versteht dich, für die Ziele zählt aber nur Koreanisch.</span>
              ) : (
                <button type="button" className="btn-ghost px-2 py-1 text-xs" aria-expanded={keys} onClick={() => setKeys(!keys)}>
                  ⌨️ Tastatur {keys ? 'ausblenden' : 'einblenden'}
                </button>
              )}
            </div>
          </form>
          {!german && keys && <HangulKeyboard onJamo={(j) => edit((b) => typeJamo(b, j))} onErase={() => edit(eraseJamo)} onSpace={() => edit((b) => `${b} `)} />}
        </>
      )}
      <p className="text-center text-xs text-stone-500 dark:text-rose-100/60">Antworten und Stimme sind KI-erzeugt und können Fehler enthalten.</p>
      <div ref={end} />
    </div>
  )
}

function Bubble({ turn, scene }: { turn: ChatTurn; scene: Scene }) {
  const [open, setOpen] = useState(false)
  if (turn.who === 'user') {
    const hints = endingHints(turn.ko)
    return (
      <div className="ml-auto w-fit max-w-[85%] space-y-2">
        <p className="rounded-2xl rounded-br-sm bg-pink-600 px-4 py-2.5 text-lg break-words text-white">{turn.ko}</p>
        {hints.length > 0 && (
          <div className="rounded-xl bg-amber-50 px-3 py-2 dark:bg-amber-400/10">
            <div className="text-xs font-bold text-amber-800 dark:text-amber-200">💡 Verständlich, aber besser so:</div>
            {hints.map((h) => (
              <Fix key={h.wrong} {...h} />
            ))}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="card w-fit max-w-[85%] rounded-bl-sm px-4 py-3">
      <div className="text-xs font-semibold text-stone-500 dark:text-rose-100/60">{scene.who}</div>
      <p className="ko text-xl font-bold break-words" lang="ko">
        {turn.ko}
      </p>
      {open && <p className="animate-pop text-sm text-stone-700 dark:text-rose-100/80">{turn.de}</p>}
      <div className="-ml-3 flex items-center">
        <ListenButtons text={turn.ko} voice={scene.voice} />
        <button type="button" className="btn-ghost px-2 text-xs" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Übersetzung ausblenden' : 'Übersetzung'}
        </button>
      </div>
    </div>
  )
}

/** Drei Vorschläge: antippen zeigt die Bedeutung, dann abschicken */
function Suggestions({ list, onSend }: { list: ChatLine[]; onSend: (ko: string) => void }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-stone-500 dark:text-rose-100/60">Das könntest du sagen (antippen zeigt die Bedeutung):</div>
      {list.map((v, i) => (
        <div key={v.ko} className={cx('card transition', open === i && 'border-pink-300')}>
          <button type="button" className="ko w-full px-4 py-2.5 text-left text-lg font-bold" lang="ko" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
            {v.ko}
          </button>
          {open === i && (
            <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
              <span className="min-w-0 flex-1 text-sm">{v.de}</span>
              <ListenButtons text={v.ko} />
              <button type="button" className="btn-primary px-3 py-1 text-sm" onClick={() => onSend(v.ko)}>
                Senden
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
