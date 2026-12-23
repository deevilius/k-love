import { useState } from 'react'
import type { AttachQuestion } from '../logic/questionTypes'
import { speakKorean } from '../speech/speech'
import { cx } from '../../../shared/util'
import { PromptCard, Tile, useExerciseKeys, type ExerciseProps } from './shared'
import { DragGhost, useTileDrag } from './useTileDrag'

/**
 * Endungen anhängen: Der Satz steht da, an den markierten Wörtern fehlt die Endung.
 * Kacheln ziehen oder antippen, sie rasten am Wort ein. Tippen auf eine gesetzte Endung nimmt sie zurück.
 * Tasten: 1–9 Kachel, ←/→ Wort wählen, Rücktaste, Enter. Der Tipp streicht die Hälfte der falschen Endungen.
 */
export default function AttachExercise({ q, header, answered, onAnswer, hints = 0 }: ExerciseProps<AttachQuestion>) {
  /** Je Lücke: welche Kachel (Index in tiles) dort hängt */
  const [slots, setSlots] = useState<(number | null)[]>(() => q.answer.map(() => null))
  const [selected, setSelected] = useState<number | null>(null)
  // Kacheln, die der Tipp streicht (einmal ausgelost)
  const [struck] = useState(() => {
    const wrong = q.tiles.map((_, i) => i).filter((i) => !q.answer.includes(q.tiles[i]))
    return wrong.sort(() => Math.random() - 0.5).slice(0, Math.max(1, Math.floor(wrong.length / 2)))
  })
  const isStruck = (i: number) => hints > 0 && struck.includes(i)
  // Gestrichene Kacheln zählen auch dann nicht mehr, wenn sie schon am Wort hingen
  const placed = slots.map((i) => (i !== null && !answered && isStruck(i) ? null : i))
  const full = placed.every((i) => i !== null)

  const move = (i: number, k: number) => {
    if (answered || isStruck(i)) return
    const next = [...placed]
    const from = next.indexOf(i)
    if (from >= 0) next[from] = next[k]
    next[k] = i
    setSlots(next)
    setSelected(null)
  }
  const unplace = (k: number) => !answered && setSlots(placed.map((x, n) => (n === k ? null : x)))
  const pick = (i: number) => {
    if (answered || placed.includes(i)) return
    // Bei nur einer Lücke ersetzt ein Tipp auf eine andere Kachel die Endung direkt
    const target = selected ?? (placed.length === 1 ? 0 : placed.indexOf(null))
    if (target >= 0) move(i, target)
  }
  const tapSlot = (k: number) => {
    if (answered) return
    if (placed[k] !== null) {
      unplace(k)
      setSelected(k)
    } else setSelected(selected === k ? null : k)
  }
  const check = () => {
    if (answered || !full) return
    const ends = placed.map((i) => q.tiles[i!])
    let k = 0
    const given = q.words.map((w) => (w.gap ? w.ko + ends[k++] : w.ko)).join(' ')
    onAnswer(given === q.sentence, undefined, { given })
  }

  useExerciseKeys(!answered, (e) => {
    const n = Number(e.key)
    if (n >= 1 && n <= q.tiles.length) {
      e.preventDefault()
      pick(n - 1)
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      const last = placed.map((x, k) => (x !== null ? k : -1)).filter((k) => k >= 0).pop()
      if (last !== undefined) unplace(last)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const step = e.key === 'ArrowLeft' ? -1 : 1
      setSelected((s) => (s === null ? (step > 0 ? 0 : placed.length - 1) : (s + step + placed.length) % placed.length))
    } else if (e.key === 'Enter' && full) {
      e.preventDefault()
      check()
    }
  })

  const { ghost, over, startDrag, clickAllowed } = useTileDrag(!answered, (i, target) => {
    if (target !== 'pool') return move(i, target)
    const from = placed.indexOf(i)
    if (from >= 0) unplace(from)
  })

  let gap = -1
  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        <div className="text-3xl leading-snug font-bold">„{q.prompt}“</div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3 pt-4" lang="ko" aria-label="Dein Satz">
          {q.words.map((w, n) => {
            if (!w.gap)
              return (
                <span key={n} className="ko text-3xl font-bold">
                  {w.ko}
                </span>
              )
            const k = ++gap
            const i = placed[k]
            const right = answered && i !== null ? q.tiles[i] === q.answer[k] : undefined
            return (
              // Das ganze Wort ist Ablagefläche – man muss die kleine Lücke nicht genau treffen
              <span
                key={n}
                data-slot={k}
                className={cx(
                  'ko inline-flex items-center rounded-2xl py-1 pr-1 pl-3 text-3xl font-bold transition',
                  over === k && 'ring-2 ring-pink-400',
                  selected === k && 'ring-2 ring-pink-500',
                  right === undefined && 'bg-rose-50 dark:bg-white/5',
                  right === true && 'bg-emerald-100 dark:bg-emerald-500/30',
                  right === false && 'animate-shake bg-rose-100 dark:bg-rose-500/30',
                )}
              >
                {w.ko}
                <button
                  type="button"
                  disabled={answered}
                  onClick={() => clickAllowed() && tapSlot(k)}
                  onPointerDown={i !== null ? startDrag(i) : undefined}
                  aria-label={i === null ? `Endung für ${w.ko}, frei` : `Endung für ${w.ko}: ${q.tiles[i]}`}
                  className={cx(
                    'grid h-12 touch-none place-items-center rounded-xl transition select-none',
                    i === null ? 'ml-1 min-w-12 border-2 border-dashed border-pink-300 dark:border-pink-400/50' : 'animate-pop min-w-10 px-0.5 text-pink-700 dark:text-pink-300',
                    ghost && ghost.i === i && 'opacity-40',
                    right === true && 'text-emerald-700 dark:text-emerald-200',
                    right === false && 'text-rose-700 line-through dark:text-rose-200',
                  )}
                >
                  {i === null ? <span className="font-sans text-sm font-normal text-stone-400">?</span> : q.tiles[i]}
                </button>
              </span>
            )
          })}
        </div>
      </PromptCard>

      {!answered && (
        <>
          <div className={cx('flex min-h-16 flex-wrap justify-center gap-2 rounded-2xl p-1 transition', over === 'pool' && 'bg-pink-50 ring-2 ring-pink-300 dark:bg-pink-500/10')} data-pool>
            {q.tiles.map((t, i) => {
              const off = placed.includes(i) || isStruck(i)
              return (
                <div key={i} onPointerDown={off ? undefined : startDrag(i)} className={cx('touch-none select-none', !off && 'cursor-grab active:cursor-grabbing', ghost?.i === i && 'opacity-40')}>
                  <Tile label={t} n={i + 1} onClick={() => clickAllowed() && pick(i)} disabled={off} className={isStruck(i) ? 'line-through' : undefined} />
                </div>
              )
            })}
          </div>
          <DragGhost ghost={ghost} tiles={q.tiles} />
          <p className="text-center text-xs text-stone-500 dark:text-rose-100/60">Zieh eine Endung an das Wort oder tippe sie an.</p>
          <div className="flex justify-center">
            <button type="button" className="btn-primary" onClick={check} disabled={!full} title="Prüfen (Enter)">
              Prüfen
            </button>
          </div>
        </>
      )}

      {answered && (
        <div className="card animate-pop flex flex-wrap justify-center gap-2 p-4" aria-label="Wort für Wort">
          {q.gloss.map((g, i) => (
            <button key={i} type="button" onClick={() => speakKorean(g.ko)} className="rounded-xl bg-rose-50 px-3 py-2 text-left dark:bg-white/5">
              <span className="ko block text-xl font-bold text-pink-700 dark:text-pink-300">{g.ko}</span>
              <span className="block text-xs text-stone-600 dark:text-rose-100/70">{g.de}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
