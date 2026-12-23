import { useEffect, useRef, useState } from 'react'
import type { SpeakQuestion } from '../logic/questionTypes'
import { clipUrl, speakKorean } from '../speech/speech'
import { cx } from '../../../shared/util'
import { ListenButtons, PromptCard, useExerciseKeys, type ExerciseProps } from './shared'
import { duckBgm } from '../../music'

/** Längste Aufnahme in Sekunden */
const MAX_SECONDS = 6
/** Balken je Lautstärkekurve */
const BARS = 48

type MicState = 'idle' | 'recording' | 'recorded' | 'unavailable'

/** Lautstärkekurve einer Aufnahme: BARS Werte zwischen 0 und 1, Stille am Rand abgeschnitten */
async function envelope(data: ArrayBuffer): Promise<number[]> {
  const ctx = new AudioContext()
  try {
    const buf = await ctx.decodeAudioData(data)
    const ch = buf.getChannelData(0)
    const max = ch.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1
    // Stille am Anfang und Ende überspringen, damit beide Kurven gleich beginnen
    const threshold = max * 0.08
    let start = ch.findIndex((v) => Math.abs(v) > threshold)
    let end = ch.length - 1
    while (end > start && Math.abs(ch[end]) <= threshold) end--
    if (start < 0) start = 0
    const len = Math.max(1, end - start)
    const out: number[] = []
    for (let i = 0; i < BARS; i++) {
      const a = start + Math.floor((i * len) / BARS)
      const b = start + Math.floor(((i + 1) * len) / BARS)
      let sum = 0
      for (let k = a; k < b; k++) sum += ch[k] * ch[k]
      out.push(Math.sqrt(sum / Math.max(1, b - a)) / max)
    }
    const peak = Math.max(...out) || 1
    return out.map((v) => v / peak)
  } finally {
    void ctx.close()
  }
}

function Wave({ values, label, className }: { values?: number[]; label: string; className: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-right text-xs font-semibold text-stone-500 dark:text-rose-100/60">{label}</span>
      <div className="flex h-12 flex-1 items-center gap-[2px]" aria-hidden>
        {(values ?? Array.from({ length: BARS }, () => 0)).map((v, i) => (
          <span key={i} className={cx('flex-1 rounded-full', className)} style={{ height: `${Math.max(6, v * 100)}%`, opacity: values ? 1 : 0.2 }} />
        ))}
      </div>
    </div>
  )
}

/**
 * Nachsprechen (Shadowing): Vorlage hören → selbst aufnehmen → beides vergleichen → selbst bewerten.
 * Die Aufnahme bleibt nur im Arbeitsspeicher und wird nirgends gespeichert.
 * Ohne Mikrofon: laut nachsprechen und selbst bewerten.
 */
export default function SpeakExercise({ q, header, answered, onAnswer }: ExerciseProps<SpeakQuestion>) {
  const [mic, setMic] = useState<MicState>(() => (typeof navigator !== 'undefined' && 'mediaDevices' in navigator && typeof MediaRecorder !== 'undefined' ? 'idle' : 'unavailable'))
  const [ownUrl, setOwnUrl] = useState<string>()
  const [model, setModel] = useState<number[]>()
  const [own, setOwn] = useState<number[]>()
  const [heard, setHeard] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const stopTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Vorlage einmal vorspielen und ihre Lautstärkekurve laden
  useEffect(() => {
    const t = setTimeout(() => {
      speakKorean(q.say)
      setHeard(true)
    }, 250)
    const url = clipUrl(q.say)
    if (url)
      void fetch(url)
        .then((r) => r.arrayBuffer())
        .then(envelope)
        .then(setModel)
        .catch(() => {})
    return () => clearTimeout(t)
  }, [q.say])

  // Aufnahme freigeben, wenn die Frage wechselt
  useEffect(() => () => void (ownUrl && URL.revokeObjectURL(ownUrl)), [ownUrl])
  useEffect(
    () => () => {
      clearTimeout(stopTimer.current)
      if (recorder.current?.state === 'recording') recorder.current.stop()
    },
    [],
  )

  const start = async () => {
    if (answered || mic === 'recording') return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        duckBgm('mic', null)
        const blob = new Blob(chunks, { type: rec.mimeType })
        setOwnUrl(URL.createObjectURL(blob))
        setMic('recorded')
        try {
          setOwn(await envelope(await blob.arrayBuffer()))
        } catch {
          setOwn(undefined)
        }
      }
      recorder.current = rec
      duckBgm('mic', 0) // Musik soll nicht mit aufs Band
      rec.start()
      setMic('recording')
      stopTimer.current = setTimeout(() => rec.state === 'recording' && rec.stop(), MAX_SECONDS * 1000)
    } catch {
      setMic('unavailable')
    }
  }

  const stop = () => {
    clearTimeout(stopTimer.current)
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }

  const playOwn = (then?: () => void) => {
    if (!ownUrl) return
    const a = new Audio(ownUrl)
    if (then) a.addEventListener('ended', then, { once: true })
    const unduck = () => duckBgm('own', null)
    for (const ev of ['ended', 'pause', 'error']) a.addEventListener(ev, unduck)
    duckBgm('own', 0.3)
    void a.play().catch(unduck)
  }

  /** Erst die Vorlage, dann die eigene Aufnahme */
  const playBoth = () => speakKorean(q.say, { onEnd: () => setTimeout(() => playOwn(), 300) })

  const rate = (grade: 0 | 2 | 3) => {
    if (answered) return
    stop()
    onAnswer(grade > 0, undefined, { given: grade === 3 ? 'klang gleich' : grade === 2 ? 'fast' : 'nochmal üben', grade })
  }

  const canRate = heard && mic !== 'recording'

  useExerciseKeys(!answered, (e) => {
    if (e.key === ' ') {
      e.preventDefault()
      if (mic === 'recording') stop()
      else if (mic !== 'unavailable') void start()
    } else if (canRate && (e.key === '1' || e.key === '2' || e.key === '3')) {
      e.preventDefault()
      rate(e.key === '1' ? 3 : e.key === '2' ? 2 : 0)
    }
  })

  return (
    <>
      <PromptCard header={header} caption={q.caption}>
        <div className={cx('ko font-bold text-pink-700 dark:text-pink-300', q.ko.length > 10 ? 'text-3xl leading-snug' : 'text-5xl')} lang="ko">
          {q.ko}
        </div>
        {q.rom && <div className="text-lg font-extrabold tracking-wide">{q.rom}</div>}
        <div className="text-base text-stone-600 dark:text-rose-100/70">„{q.de}“</div>
        <ListenButtons text={q.say} className="pt-1" />
      </PromptCard>

      <div className="card space-y-4 p-5">
        {mic === 'unavailable' ? (
          <p className="text-sm text-stone-600 dark:text-rose-100/70">
            🎙️ Kein Mikrofon verfügbar – sprich einfach laut nach (ruhig zwei-, dreimal) und bewerte dich danach selbst.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {mic === 'recording' ? (
                <button type="button" className="btn-danger animate-pulse" onClick={stop} disabled={answered}>
                  ⏹ Stopp
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={() => void start()} disabled={answered} title="Aufnehmen (Leertaste)">
                  🎙️ {mic === 'recorded' ? 'Nochmal aufnehmen' : 'Aufnehmen'}
                </button>
              )}
              {ownUrl && mic !== 'recording' && (
                <>
                  <button type="button" className="btn-outline" onClick={() => playOwn()}>
                    ▶️ Meine Aufnahme
                  </button>
                  <button type="button" className="btn-outline" onClick={playBoth}>
                    🔁 Beide nacheinander
                  </button>
                </>
              )}
            </div>
            <div className="space-y-1">
              <Wave values={model} label="Vorlage" className="bg-pink-400 dark:bg-pink-400/80" />
              <Wave values={own} label="Du" className="bg-purple-400 dark:bg-purple-400/80" />
            </div>
            <p className="text-center text-xs text-stone-500 dark:text-rose-100/60">
              {mic === 'recording'
                ? `Sprich jetzt … (höchstens ${MAX_SECONDS} Sekunden)`
                : 'Achte auf Länge, Betonung und wo die Stimme lauter wird. Die Aufnahme wird nicht gespeichert.'}
            </p>
          </>
        )}

        {!answered && (
          <div className="space-y-2">
            <div className="text-center text-sm font-semibold">Wie klang es?</div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" className="btn-outline" disabled={!canRate} onClick={() => rate(3)}>
                <span className="mr-1 text-[10px] text-stone-400">1</span>😀 Wie die Vorlage
              </button>
              <button type="button" className="btn-outline" disabled={!canRate} onClick={() => rate(2)}>
                <span className="mr-1 text-[10px] text-stone-400">2</span>🙂 Fast
              </button>
              <button type="button" className="btn-outline" disabled={!canRate} onClick={() => rate(0)}>
                <span className="mr-1 text-[10px] text-stone-400">3</span>🔁 Nochmal üben
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
