import { useEffect, useState } from 'react'
import { useDramas, useHangulProgress, useSettings } from '../db/repo'
import { LESSONS, PASS_SCORE, isUnlocked, lessonCards, type HangulProgress, type Lesson } from '../lib/hangul'
import { gameOf } from '../lib/gamify'
import type { Story } from '../lib/koreanStories'
import { cardTheme } from '../lib/seasons'
import { setSfx } from '../lib/sfx'
import { setAutoplay, setSpeechVoice } from '../lib/speech'
import Done from '../components/hangul/Done'
import { BlitzRound, MemoryGame, StoryReader } from '../components/hangul/Games'
import Intro from '../components/hangul/Intro'
import LearnCards from '../components/hangul/LearnCards'
import Overview from '../components/hangul/Overview'
import Quiz, { sessionLesson, type RoundResult, type Session } from '../components/hangul/Quiz'
import SeasonPanel from '../components/hangul/SeasonPanel'
import { CardThemeContext } from '../components/hangul/shared'

type View =
  | { name: 'overview' }
  | { name: 'intro'; lesson: Lesson }
  | { name: 'learn'; lesson: Lesson }
  | { name: 'quiz'; session: Session; round: number }
  | { name: 'done'; session: Session; result: RoundResult }
  | { name: 'blitz' }
  | { name: 'memory' }
  | { name: 'story'; story: Story }
  | { name: 'season' }

type LibraryTitle = { title: string; originalTitle?: string }
const NO_DRAMAS: LibraryTitle[] = []
let roundSeq = 0

export default function Hangul() {
  const progress = useHangulProgress()
  const dramas = useDramas()
  const settings = useSettings()
  // Gespeicherte Stimme und Einstellungen für alles auf dieser Seite
  useEffect(() => void setSpeechVoice(settings.koVoice), [settings.koVoice])
  useEffect(() => setSfx(settings.koSfx), [settings.koSfx])
  useEffect(() => setAutoplay(settings.koAutoplay), [settings.koAutoplay])
  const [view, setView] = useState<View>({ name: 'overview' })
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view.name])
  const start = (session: Session) => setView({ name: 'quiz', session, round: ++roundSeq })
  const overview = () => setView({ name: 'overview' })
  const season = () => setView({ name: 'season' })
  const theme = cardTheme(gameOf(progress).cosmetics.theme).gradient

  return <CardThemeContext.Provider value={theme}>{render()}</CardThemeContext.Provider>

  function render() {
    switch (view.name) {
      case 'intro':
        return (
          <Intro
            lesson={view.lesson}
            library={dramas ?? NO_DRAMAS}
            practiced={progress.best[view.lesson.id] !== undefined}
            onLearn={() => setView({ name: 'learn', lesson: view.lesson })}
            onStart={() => start({ kind: 'lesson', lesson: view.lesson })}
            onBack={overview}
          />
        )
      case 'learn':
        return (
          <LearnCards
            title={view.lesson.title}
            cards={lessonCards(view.lesson, dramas ?? NO_DRAMAS)}
            onDone={() => start({ kind: 'lesson', lesson: view.lesson })}
            onBack={() => setView({ name: 'intro', lesson: view.lesson })}
          />
        )
      case 'quiz':
        // Erst starten, wenn die Bibliothek geladen ist (Titel-Stufe)
        return dramas ? (
          <Quiz key={view.round} session={view.session} progress={progress} library={dramas} onCancel={overview} onDone={(result) => setView({ name: 'done', session: view.session, result })} />
        ) : null
      case 'done': {
        const lesson = sessionLesson(view.session)
        const next = lesson ? nextLesson(lesson, progress) : undefined
        return (
          <Done
            result={view.result}
            practice={!lesson}
            next={next}
            onAgain={() => start(view.session)}
            onNext={(l) => setView({ name: 'intro', lesson: l })}
            onOverview={overview}
            onSeason={season}
          />
        )
      }
      case 'blitz':
        return <BlitzRound progress={progress} onBack={overview} onSeason={season} />
      case 'memory':
        return <MemoryGame progress={progress} onBack={overview} onSeason={season} />
      case 'story':
        return <StoryReader story={view.story} onBack={overview} onSeason={season} />
      case 'season':
        return <SeasonPanel progress={progress} onBack={overview} />
      default:
        return (
          <Overview
            progress={progress}
            library={dramas ?? NO_DRAMAS}
            onOpen={(lesson) => setView({ name: 'intro', lesson })}
            onMix={() => start({ kind: 'mix' })}
            onMistakes={() => start({ kind: 'mistakes' })}
            onBoss={(group) => start({ kind: 'boss', group })}
            onBlitz={() => setView({ name: 'blitz' })}
            onMemory={() => setView({ name: 'memory' })}
            onStory={(story) => setView({ name: 'story', story })}
            onSeason={season}
          />
        )
    }
  }
}

/** Die nächste freie, noch nicht bestandene Stufe nach dieser (sonst die direkt folgende, falls frei) */
function nextLesson(lesson: Lesson, p: HangulProgress): Lesson | undefined {
  const after = LESSONS.slice(LESSONS.indexOf(lesson) + 1).filter((l) => isUnlocked(l, p))
  return after.find((l) => (p.best[l.id] ?? 0) < PASS_SCORE) ?? after[0]
}
