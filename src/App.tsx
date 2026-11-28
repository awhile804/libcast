import { useCallback, useEffect, useRef, useState } from 'react'
import { ScriptIntake } from './components/ScriptIntake'
import { LiveDashboard } from './components/LiveDashboard'
import { SAMPLE_SCRIPT, SAMPLE_TITLE } from './data/sampleScript'
import { useSpeechRecognition } from './hooks/useSpeechRecognition'
import { matchSpokenToPoints } from './lib/matchSpeech'
import { structureScript } from './lib/structure'
import type { AppPhase, StructuredOutline } from './lib/types'
import './App.css'

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('intake')
  const [title, setTitle] = useState(SAMPLE_TITLE)
  const [script, setScript] = useState(SAMPLE_SCRIPT)
  const [structuring, setStructuring] = useState(false)
  const [outline, setOutline] = useState<StructuredOutline | null>(null)
  const [lastMatchScore, setLastMatchScore] = useState<number | null>(null)
  const speech = useSpeechRecognition()
  const lastAdvanceAt = useRef(0)
  const lastMatchedId = useRef<string | null>(null)

  const handleLoadSample = () => {
    setTitle(SAMPLE_TITLE)
    setScript(SAMPLE_SCRIPT)
  }

  const handleStructure = () => {
    setStructuring(true)
    // Yield so the button can show "Structuring…"
    window.setTimeout(() => {
      const next = structureScript(script, { title: title || SAMPLE_TITLE })
      setOutline(next)
      setStructuring(false)
      speech.reset()
      setLastMatchScore(null)
      lastMatchedId.current = null
      setPhase('live')
    }, 40)
  }

  const completePoint = useCallback((id: string) => {
    setOutline((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        points: prev.points.map((p) => (p.id === id ? { ...p, done: true } : p)),
      }
    })
    lastAdvanceAt.current = Date.now()
    lastMatchedId.current = id
  }, [])

  const undoLast = () => {
    setOutline((prev) => {
      if (!prev) return prev
      const done = prev.points.filter((p) => p.done)
      if (done.length === 0) return prev
      const last = done[done.length - 1]
      return {
        ...prev,
        points: prev.points.map((p) => (p.id === last.id ? { ...p, done: false } : p)),
      }
    })
  }

  const resetProgress = () => {
    setOutline((prev) =>
      prev
        ? { ...prev, points: prev.points.map((p) => ({ ...p, done: false })) }
        : prev,
    )
    speech.reset()
    setLastMatchScore(null)
    lastMatchedId.current = null
  }

  const resetSpeech = speech.reset
  const speechListening = speech.listening
  const speechRecent = speech.recent

  // Auto-advance from speech
  useEffect(() => {
    if (phase !== 'live' || !outline || !speechListening) return
    if (speechRecent.trim().length < 12) return

    const now = Date.now()
    if (now - lastAdvanceAt.current < 1600) return

    const match = matchSpokenToPoints(outline.points, speechRecent, {
      threshold: 0.4,
      lookahead: 3,
    })
    setLastMatchScore(match.score > 0 ? match.score : null)

    if (match.pointId && match.pointId !== lastMatchedId.current) {
      completePoint(match.pointId)
      // Clear buffer bias after advance so the next point needs fresh speech
      resetSpeech()
    }
  }, [phase, outline, speechListening, speechRecent, resetSpeech, completePoint])

  const toggleListen = () => {
    if (speech.listening) speech.stop()
    else {
      speech.reset()
      speech.start()
    }
  }

  return (
    <div className={`app shell-${phase}`}>
      <div className="atmosphere" aria-hidden />
      <div className="grain" aria-hidden />
      {phase === 'intake' && (
        <ScriptIntake
          title={title}
          script={script}
          onTitleChange={setTitle}
          onScriptChange={setScript}
          onLoadSample={handleLoadSample}
          onStructure={handleStructure}
          structuring={structuring}
        />
      )}
      {phase === 'live' && outline && (
        <LiveDashboard
          outline={outline}
          listening={speech.listening}
          speechSupported={speech.supported}
          transcriptSnippet={speech.recent}
          speechError={speech.error}
          lastMatchScore={lastMatchScore}
          onToggleListen={toggleListen}
          onComplete={completePoint}
          onUndoLast={undoLast}
          onResetProgress={resetProgress}
          onBack={() => {
            speech.stop()
            setPhase('intake')
          }}
        />
      )}
    </div>
  )
}
