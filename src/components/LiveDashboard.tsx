import { AnimatePresence, motion } from 'framer-motion'
import { sectionMeta } from '../lib/oratory'
import type { StructuredOutline, TalkingPoint } from '../lib/types'

interface LiveDashboardProps {
  outline: StructuredOutline
  listening: boolean
  speechSupported: boolean
  transcriptSnippet: string
  speechError: string | null
  lastMatchScore: number | null
  onToggleListen: () => void
  onComplete: (id: string) => void
  onUndoLast: () => void
  onResetProgress: () => void
  onBack: () => void
}

export function LiveDashboard({
  outline,
  listening,
  speechSupported,
  transcriptSnippet,
  speechError,
  lastMatchScore,
  onToggleListen,
  onComplete,
  onUndoLast,
  onResetProgress,
  onBack,
}: LiveDashboardProps) {
  const remaining = outline.points.filter((p) => !p.done)
  const doneCount = outline.points.length - remaining.length
  const progress = outline.points.length
    ? doneCount / outline.points.length
    : 0
  const current = remaining[0] ?? null
  const upcoming = remaining.slice(1, 7)
  const currentSection = current ? sectionMeta(current.sectionId) : null

  return (
    <div className="live">
      <header className="live-top">
        <div className="live-brand-block">
          <button type="button" className="text-btn" onClick={onBack}>
            ← Script
          </button>
          <div>
            <p className="live-brand">Libcast</p>
            <h2 className="live-title">{outline.title}</h2>
          </div>
        </div>
        <div className="live-controls">
          <button type="button" className="btn ghost sm" onClick={onUndoLast} disabled={doneCount === 0}>
            Undo
          </button>
          <button type="button" className="btn ghost sm" onClick={onResetProgress} disabled={doneCount === 0}>
            Reset
          </button>
          <button
            type="button"
            className={`btn ${listening ? 'danger' : 'primary'} sm`}
            onClick={onToggleListen}
            disabled={!speechSupported}
            title={speechSupported ? undefined : 'Use Chrome or Edge for mic listening'}
          >
            <span className={`mic-dot ${listening ? 'on' : ''}`} aria-hidden />
            {listening ? 'Listening' : speechSupported ? 'Start listening' : 'Mic unavailable'}
          </button>
        </div>
      </header>

      <div className="progress-track" aria-label="Progress">
        <motion.div
          className="progress-fill"
          initial={false}
          animate={{ scaleX: progress }}
          transition={{ type: 'spring', stiffness: 220, damping: 28 }}
        />
        <span className="progress-label">
          {doneCount}/{outline.points.length} · {Math.round(progress * 100)}%
        </span>
      </div>

      <div className="live-stage">
        <AnimatePresence mode="wait">
          {current && currentSection ? (
            <motion.div
              key={current.id}
              className="current-block"
              initial={{ opacity: 0, y: 28, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -24, filter: 'blur(8px)' }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="section-kicker">
                <span className="latin">{currentSection.latin}</span>
                <span className="sep">·</span>
                <span>{currentSection.title}</span>
              </p>
              <h3 className="current-cue">{current.cue}</h3>
              <p className="section-hint">{currentSection.hint}</p>
              <button
                type="button"
                className="btn primary lg tap-complete"
                onClick={() => onComplete(current.id)}
              >
                Mark covered
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              className="current-block done-state"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
            >
              <p className="section-kicker">
                <span className="latin">Finis</span>
              </p>
              <h3 className="current-cue">Monologue cues cleared.</h3>
              <p className="section-hint">Reset to run it again, or go back to reshape the outline.</p>
            </motion.div>
          )}
        </AnimatePresence>

        <aside className="upcoming" aria-label="Upcoming points">
          <p className="upcoming-label">Next up</p>
          <ul>
            <AnimatePresence initial={false}>
              {upcoming.map((p, i) => (
                <UpcomingRow key={p.id} point={p} index={i} onComplete={onComplete} />
              ))}
            </AnimatePresence>
            {upcoming.length === 0 && remaining.length <= 1 && (
              <li className="upcoming-empty">No further cues</li>
            )}
          </ul>
        </aside>
      </div>

      <footer className="live-footer">
        <div className={`listen-pill ${listening ? 'hot' : ''}`}>
          <span className={`mic-dot ${listening ? 'on' : ''}`} aria-hidden />
          <span>{listening ? 'Ear open' : 'Mic idle'}</span>
          {lastMatchScore != null && listening && (
            <span className="match-score">match {(lastMatchScore * 100).toFixed(0)}%</span>
          )}
        </div>
        <p className="transcript" title={transcriptSnippet}>
          {transcriptSnippet
            ? `“…${transcriptSnippet.slice(-160)}”`
            : speechSupported
              ? 'Transcript will appear here while you speak.'
              : 'Browser STT unavailable — tap Mark covered to advance.'}
        </p>
        {speechError && <p className="speech-error">{speechError}</p>}
      </footer>
    </div>
  )
}

function UpcomingRow({
  point,
  index,
  onComplete,
}: {
  point: TalkingPoint
  index: number
  onComplete: (id: string) => void
}) {
  const meta = sectionMeta(point.sectionId)
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.28, delay: index * 0.03 }}
      className="upcoming-item"
    >
      <button type="button" onClick={() => onComplete(point.id)}>
        <span className="up-latin">{meta.latin}</span>
        <span className="up-cue">{point.cue}</span>
      </button>
    </motion.li>
  )
}
