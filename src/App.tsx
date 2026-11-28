import { useCallback, useEffect, useRef, useState } from 'react'
import { ScriptIntake } from './components/ScriptIntake'
import { LiveDashboard } from './components/LiveDashboard'
import { SAMPLE_SCRIPT, SAMPLE_TITLE } from './data/sampleScript'
import { useSpeechRecognition } from './hooks/useSpeechRecognition'
import { matchSpokenToPoints } from './lib/matchSpeech'
import { structureScript } from './lib/structure'
import type { AppPhase, PointStatus, StructuredOutline } from './lib/types'
import './App.css'

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('intake')
  const [title, setTitle] = useState(SAMPLE_TITLE)
  const [script, setScript] = useState(SAMPLE_SCRIPT)
  const [targetMinutes, setTargetMinutes] = useState(20)
  const [structuring, setStructuring] = useState(false)
  const [outline, setOutline] = useState<StructuredOutline | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [lastMatchScore, setLastMatchScore] = useState<number | null>(null)
  const [elapsedSec, setElapsedSec] = useState(0)
  const speech = useSpeechRecognition()
  const lastAdvanceAt = useRef(0)
  const lastMatchedId = useRef<string | null>(null)
  const statusHistory = useRef<{ id: string; prev: PointStatus }[]>([])
  const liveStartedAt = useRef<number | null>(null)

  const handleLoadSample = () => {
    setTitle(SAMPLE_TITLE)
    setScript(SAMPLE_SCRIPT)
    setTargetMinutes(20)
  }

  const firstOpenId = (points: StructuredOutline['points']) =>
    points.find((p) => p.status === 'open')?.id ?? points[0]?.id ?? null

  const handleStructure = () => {
    setStructuring(true)
    window.setTimeout(() => {
      const next = structureScript(script, {
        title: title || SAMPLE_TITLE,
        targetMinutes,
      })
      setOutline(next)
      setFocusId(firstOpenId(next.points))
      setStructuring(false)
      speech.reset()
      setLastMatchScore(null)
      lastMatchedId.current = null
      statusHistory.current = []
      liveStartedAt.current = Date.now()
      setElapsedSec(0)
      setPhase('live')
    }, 40)
  }

  const setStatus = useCallback((id: string, status: PointStatus) => {
    setOutline((prev) => {
      if (!prev) return prev
      const point = prev.points.find((p) => p.id === id)
      if (!point || point.status === status) return prev
      statusHistory.current.push({ id, prev: point.status })
      if (statusHistory.current.length > 40) statusHistory.current.shift()

      const points = prev.points.map((p) => (p.id === id ? { ...p, status } : p))
      if (status === 'covered' || status === 'skipped') {
        lastAdvanceAt.current = Date.now()
        lastMatchedId.current = id
        const nextOpen =
          points.find((p) => p.status === 'open') ??
          points.find((p) => p.status === 'parked')
        setFocusId(nextOpen?.id ?? id)
      }
      return { ...prev, points }
    })
  }, [])

  const undoLast = () => {
    const entry = statusHistory.current.pop()
    if (!entry) return
    setOutline((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        points: prev.points.map((p) =>
          p.id === entry.id ? { ...p, status: entry.prev } : p,
        ),
      }
    })
    setFocusId(entry.id)
  }

  const resetProgress = () => {
    setOutline((prev) => {
      if (!prev) return prev
      const points = prev.points.map((p) => ({ ...p, status: 'open' as const }))
      setFocusId(firstOpenId(points))
      return { ...prev, points }
    })
    speech.reset()
    setLastMatchScore(null)
    lastMatchedId.current = null
    statusHistory.current = []
    liveStartedAt.current = Date.now()
    setElapsedSec(0)
  }

  // Clock
  useEffect(() => {
    if (phase !== 'live') return
    const tick = window.setInterval(() => {
      if (liveStartedAt.current == null) return
      setElapsedSec(Math.floor((Date.now() - liveStartedAt.current) / 1000))
    }, 500)
    return () => window.clearInterval(tick)
  }, [phase])

  const resetSpeech = speech.reset
  const speechListening = speech.listening
  const speechRecent = speech.recent

  // Conservative auto-cover from speech
  useEffect(() => {
    if (phase !== 'live' || !outline || !speechListening) return
    if (speechRecent.trim().length < 16) return
    const now = Date.now()
    if (now - lastAdvanceAt.current < 2200) return

    const match = matchSpokenToPoints(outline.points, speechRecent, {
      threshold: 0.55,
      lookahead: 2,
      focusId,
    })
    setLastMatchScore(match.score > 0 ? match.score : null)

    if (match.pointId && match.pointId !== lastMatchedId.current) {
      setStatus(match.pointId, 'covered')
      resetSpeech()
    }
  }, [phase, outline, speechListening, speechRecent, resetSpeech, setStatus, focusId])

  // Keyboard — host can drive without looking at mouse
  useEffect(() => {
    if (phase !== 'live' || !outline) return

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      const open = outline.points.filter((p) => p.status === 'open')
      const focus =
        outline.points.find((p) => p.id === focusId) ?? open[0] ?? null

      if (e.code === 'Space') {
        e.preventDefault()
        if (focus && (focus.status === 'open' || focus.status === 'parked')) {
          setStatus(focus.id, 'covered')
        }
        return
      }
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault()
        if (focus?.status === 'open') setStatus(focus.id, 'parked')
        return
      }
      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault()
        if (focus && (focus.status === 'open' || focus.status === 'parked')) {
          setStatus(focus.id, 'skipped')
        }
        return
      }
      if (e.key === 'u' || e.key === 'U') {
        e.preventDefault()
        undoLast()
        return
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const list = outline.points
        if (list.length === 0) return
        const idx = Math.max(
          0,
          list.findIndex((p) => p.id === (focus?.id ?? focusId)),
        )
        const next =
          e.key === 'ArrowDown'
            ? list[Math.min(list.length - 1, idx + 1)]
            : list[Math.max(0, idx - 1)]
        if (next) setFocusId(next.id)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, outline, focusId, setStatus])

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
          targetMinutes={targetMinutes}
          onTitleChange={setTitle}
          onScriptChange={setScript}
          onTargetChange={setTargetMinutes}
          onLoadSample={handleLoadSample}
          onStructure={handleStructure}
          structuring={structuring}
        />
      )}
      {phase === 'live' && outline && (
        <LiveDashboard
          outline={outline}
          focusId={focusId}
          listening={speech.listening}
          speechSupported={speech.supported}
          transcriptSnippet={speech.recent}
          speechError={speech.error}
          lastMatchScore={lastMatchScore}
          elapsedSec={elapsedSec}
          onFocus={setFocusId}
          onSetStatus={setStatus}
          onToggleListen={toggleListen}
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
