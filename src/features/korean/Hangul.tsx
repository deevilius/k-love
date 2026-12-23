import { useEffect, useState } from 'react'
import { useHangulProgress, useSettings } from '../../db/repo'
import { lessonCards } from './logic/lessonCards'
import { nextOpenLesson } from './logic/progress'
import type { Lesson } from './logic/lessons'
import { gameOf } from './logic/gamify'
import type { Scene } from './content/koreanScenes'
import type { Story } from './content/koreanStories'
import { cardTheme } from './logic/seasons'
import { setSfx } from './speech/sfx'
import { setAutoplay, setSpeechVoice } from './speech/speech'
import { CandyGame } from './components/CandyGame'
import Done from './components/Done'
import { BlitzRound, GiftBeltGame, MemoryGame, StoryReader } from './components/Games'
import Intro from './components/Intro'
import LearnCards from './components/LearnCards'
import Overview, { type OverviewTab } from './components/Overview'
import Quiz, { sessionLesson, type RoundResult, type Session } from './components/Quiz'
import SceneChat from './components/SceneChat'
import Scenes from './components/Scenes'
import SeasonPanel from './components/SeasonPanel'
import { CardThemeContext } from './components/shared'

type View =
  | { name: 'overview' }
  | { name: 'intro'; lesson: Lesson }
  | { name: 'learn'; lesson: Lesson }
  | { name: 'quiz'; session: Session; round: number }
  | { name: 'done'; session: Session; result: RoundResult }
  | { name: 'blitz' }
  | { name: 'memory' }
  | { name: 'gifts' }
  | { name: 'candy' }
  | { name: 'story'; story: Story }
  | { name: 'season' }
  | { name: 'scenes' }
  | { name: 'chat'; scene: Scene; round: number }

let roundSeq = 0

export default function Hangul() {
  const progress = useHangulProgress()
  const settings = useSettings()
  // Gespeicherte Stimme und Einstellungen für alles auf dieser Seite
  useEffect(() => void setSpeechVoice(settings.koVoice), [settings.koVoice])
  useEffect(() => setSfx(settings.koSfx), [settings.koSfx])
  useEffect(() => setAutoplay(settings.koAutoplay), [settings.koAutoplay])
  const [view, setView] = useState<View>({ name: 'overview' })
  // Gewählter Reiter der Übersicht – bleibt beim Zurückkommen aus einer Runde erhalten
  const [tab, setTab] = useState<OverviewTab>('learn')
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view.name])
  const start = (session: Session) => setView({ name: 'quiz', session, round: ++roundSeq })
  const overview = () => setView({ name: 'overview' })
  const scenes = () => setView({ name: 'scenes' })
  const chat = (scene: Scene) => setView({ name: 'chat', scene, round: ++roundSeq })
  const season = () => setView({ name: 'season' })
  const theme = cardTheme(gameOf(progress).cosmetics.theme).gradient

  return <CardThemeContext.Provider value={theme}>{render()}</CardThemeContext.Provider>

  function render() {
    switch (view.name) {
      case 'intro':
        return (
          <Intro
            lesson={view.lesson}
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
            cards={lessonCards(view.lesson)}
            onDone={() => start({ kind: 'lesson', lesson: view.lesson })}
            onBack={() => setView({ name: 'intro', lesson: view.lesson })}
          />
        )
      case 'quiz':
        return <Quiz key={view.round} session={view.session} progress={progress} onCancel={overview} onDone={(result) => setView({ name: 'done', session: view.session, result })} />
      case 'done': {
        const lesson = sessionLesson(view.session)
        const next = lesson ? nextOpenLesson(progress, lesson) : undefined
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
      case 'gifts':
        return <GiftBeltGame progress={progress} onBack={overview} onSeason={season} />
      case 'candy':
        return <CandyGame progress={progress} onBack={overview} onSeason={season} />
      case 'story':
        return <StoryReader story={view.story} onBack={overview} onSeason={season} />
      case 'season':
        return <SeasonPanel progress={progress} onBack={overview} />
      case 'scenes':
        return <Scenes progress={progress} onScene={chat} onBack={overview} />
      case 'chat':
        return <SceneChat key={view.round} scene={view.scene} onAgain={() => chat(view.scene)} onBack={scenes} onSeason={season} />
      default:
        return (
          <Overview
            progress={progress}
            tab={tab}
            onTab={setTab}
            onOpen={(lesson) => setView({ name: 'intro', lesson })}
            onMix={() => start({ kind: 'mix' })}
            onMistakes={() => start({ kind: 'mistakes' })}
            onHangul={() => start({ kind: 'hangul' })}
            onBoss={(group) => start({ kind: 'boss', group })}
            onBlitz={() => setView({ name: 'blitz' })}
            onMemory={() => setView({ name: 'memory' })}
            onCandy={() => setView({ name: 'candy' })}
            onGifts={() => setView({ name: 'gifts' })}
            onStory={(story) => setView({ name: 'story', story })}
            onScenes={scenes}
            onSeason={season}
          />
        )
    }
  }
}
