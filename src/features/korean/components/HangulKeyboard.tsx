import { useState } from 'react'
import { KEY_ROWS, shifted } from '../logic/hangulKeyboard'
import { cx } from '../../../shared/util'

const KEY = 'ko h-11 min-w-0 flex-1 rounded-lg bg-white text-lg font-bold shadow-sm transition hover:bg-pink-50 active:scale-95 dark:bg-white/10 dark:hover:bg-white/20'

/** Koreanische Bildschirmtastatur (Standardbelegung) */
export default function HangulKeyboard({ onJamo, onErase, onSpace }: { onJamo: (jamo: string) => void; onErase: () => void; onSpace: () => void }) {
  const [shift, setShift] = useState(false)
  // Der Cursor soll im Textfeld bleiben
  const keep = (e: React.MouseEvent) => e.preventDefault()
  return (
    <div className="space-y-1.5 rounded-2xl bg-rose-100/70 p-2 dark:bg-white/5" role="group" aria-label="Koreanische Tastatur" onMouseDown={keep}>
      {KEY_ROWS.map((row, r) => (
        <div key={r} className={cx('flex gap-1 sm:gap-1.5', r === 1 && 'px-3 sm:px-6')}>
          {r === 2 && (
            <button type="button" className={cx(KEY, 'font-sans', shift && 'bg-pink-600 text-white hover:bg-pink-600 dark:bg-pink-600')} aria-pressed={shift} aria-label="Umschalten für doppelte Buchstaben" title="Doppelte Buchstaben (ㄲ, ㅆ …)" onClick={() => setShift(!shift)}>
              ⇧
            </button>
          )}
          {row.map((j) => {
            const k = shift ? shifted(j) : j
            return (
              <button
                key={j}
                type="button"
                className={KEY}
                onClick={() => {
                  onJamo(k)
                  setShift(false)
                }}
              >
                {k}
              </button>
            )
          })}
          {r === 2 && (
            <button type="button" className={cx(KEY, 'font-sans')} aria-label="Löschen" onClick={onErase}>
              ⌫
            </button>
          )}
        </div>
      ))}
      <button type="button" className={cx(KEY, 'w-full font-sans text-sm font-semibold')} onClick={onSpace}>
        Leertaste
      </button>
    </div>
  )
}
