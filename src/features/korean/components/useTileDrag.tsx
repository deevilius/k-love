import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/** Ab so vielen Pixeln Bewegung wird aus Antippen ein Ziehen */
const DRAG_START_PX = 6

/** Ziel beim Loslassen: Platz (Nummer) oder Kachelvorrat */
export type DropTarget = number | 'pool'

/** Platz (data-slot) oder Kachelvorrat (data-pool) unter dem Zeiger */
function dropTargetAt(x: number, y: number): DropTarget | null {
  const el = document.elementFromPoint(x, y)
  const slot = el?.closest<HTMLElement>('[data-slot]')
  if (slot) return Number(slot.dataset.slot)
  return el?.closest('[data-pool]') ? 'pool' : null
}

interface Ghost {
  /** Gezogene Kachel */
  i: number
  x: number
  y: number
}

/**
 * Kacheln ziehen mit Zeigerereignissen – geht mit Maus, Stift und Finger gleich.
 * Plätze tragen data-slot={Nummer}, der Vorrat data-pool. onDrop: Kachel i wurde über einem Ziel losgelassen.
 */
export function useTileDrag(active: boolean, onDrop: (i: number, target: DropTarget) => void) {
  const drag = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null)
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const [over, setOver] = useState<DropTarget | null>(null)
  /** Nach einem Ziehen kommt noch ein Klick – der soll nichts auslösen */
  const ignoreClickUntil = useRef(0)
  const clickAllowed = () => Date.now() >= ignoreClickUntil.current

  const startDrag = (i: number) => (e: ReactPointerEvent) => {
    if (!active || e.button !== 0) return
    drag.current = { i, x: e.clientX, y: e.clientY, moved: false }
  }
  const onPointer = useRef<{ move: (e: PointerEvent) => void; up: (e: PointerEvent) => void }>(null!)
  onPointer.current = {
    move: (e) => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_START_PX) return
      d.moved = true
      setGhost({ i: d.i, x: e.clientX, y: e.clientY })
      setOver(dropTargetAt(e.clientX, e.clientY))
    },
    up: (e) => {
      const d = drag.current
      drag.current = null
      if (!d?.moved) return
      ignoreClickUntil.current = Date.now() + 300
      setGhost(null)
      setOver(null)
      const target = e.type === 'pointerup' ? dropTargetAt(e.clientX, e.clientY) : null
      if (target !== null) onDrop(d.i, target)
    },
  }
  useEffect(() => {
    const move = (e: PointerEvent) => onPointer.current.move(e)
    const up = (e: PointerEvent) => onPointer.current.up(e)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  return { ghost, over, startDrag, clickAllowed }
}

/** Die Kachel unter dem Zeiger, während man zieht */
export function DragGhost({ ghost, tiles }: { ghost: Ghost | null; tiles: string[] }) {
  if (!ghost) return null
  return (
    <div
      className="ko card pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 px-4 py-3 text-2xl font-bold shadow-xl ring-2 ring-pink-400"
      style={{ left: ghost.x, top: ghost.y }}
      aria-hidden
    >
      {tiles[ghost.i]}
    </div>
  )
}
