import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { segmentMeta, SEGMENT_ORDER } from '../lib/segments'
import type { PointStatus, StructuredOutline, TalkingPoint } from '../lib/types'

interface LiveDashboardProps {
  outline: StructuredOutline
  focusId: string | null
  listening: boolean
  speechSupported: boolean
  transcriptSnippet: string
  speechError: string | null
  lastMatchScore: number | null
  elapsedSec: number
  onFocus: (id: string) => void
  onSetStatus: (id: string, status: PointStatus) => void
  onToggleListen: () => void
  onUndoLast: () => void
  onResetProgress: () => void
  onBack: () => void
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function LiveDashboard({
  outline,
  focusId,
  listening,
  speechSupported,
  transcriptSnippet,
  speechError,
  lastMatchScore,
  elapsedSec,
  onFocus,
  onSetStatus,
  onToggleListen,
  onUndoLast,
  onResetProgress,
  onBack,
}: LiveDashboardProps) {
  const covered = outline.points.filter((p) => p.status === 'covered').length
  const parked = outline.points.filter((p) => p.status === 'parked')
  const openPoints = outline.points.filter((p) => p.status === 'open')
  const openMust = openPoints.filter((p) => p.priority === 'must')
  const mustTotal = outline.points.filter((p) => p.priority === 'must').length
  const mustCovered = outline.points.filter(
    (p) => p.priority === 'must' && p.status === 'covered',
  ).length
  const targetSec = Math.max(1, outline.targetMinutes * 60)
  const timeRatio = elapsedSec / targetSec
  const overTime = elapsedSec >= targetSec
  const lateShow = timeRatio >= 0.65 || openPoints.length <= 3
  const current =
    outline.points.find((p) => p.id === focusId) ??
    openPoints[0] ??
    outline.points.find((p) => p.status === 'parked') ??
    null
  const currentMeta = current ? segmentMeta(current.segmentId) : null
  const boardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focusId || !boardRef.current) return
    const el = boardRef.current.querySelector(`[data-point-id="${focusId}"]`)
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [focusId])

  const doneish = covered + outline.points.filter((p) => p.status === 'skipped').length
  const progress = outline.points.length ? doneish / outline.points.length : 0

  return (
    <div className="live">
      <header className="live-top">
        <div className="live-brand-block">
          <button type="button" className="text-btn" onClick={onBack}>
            ← Rundown
          </button>
          <div>
            <p className="live-brand">Libcast</p>
            <h2 className="live-title">{outline.title}</h2>
          </div>
        </div>

        <div className="live-stats">
          <div className={`clock ${overTime ? 'over' : timeRatio >= 0.8 ? 'warn' : ''}`}>
            <span className="clock-now">{formatClock(elapsedSec)}</span>
            <span className="clock-sep">/</span>
            <span className="clock-target">{formatClock(targetSec)}</span>
          </div>
          <div className="stat-chip">
            <strong>{covered}</strong>/{outline.points.length} covered
          </div>
          <div className={`stat-chip must ${openMust.length ? 'hot' : ''}`}>
            <strong>{mustCovered}</strong>/{mustTotal} must
            {openMust.length > 0 && <span className="open-must"> · {openMust.length} open</span>}
          </div>
        </div>

        <div className="live-controls">
          <button type="button" className="btn ghost sm" onClick={onUndoLast} disabled={covered === 0 && parked.length === 0}>
            Undo
          </button>
          <button type="button" className="btn ghost sm" onClick={onResetProgress}>
            Reset
          </button>
          <button
            type="button"
            className={`btn ${listening ? 'danger' : 'ghost'} sm`}
            onClick={onToggleListen}
            disabled={!speechSupported}
            title={speechSupported ? 'Optional — conservative auto-cover' : 'Chrome/Edge for mic'}
          >
            <span className={`mic-dot ${listening ? 'on' : ''}`} aria-hidden />
            {listening ? 'Listening' : speechSupported ? 'Listen' : 'No mic'}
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
        <div
          className="time-marker"
          style={{ left: `${Math.min(100, timeRatio * 100)}%` }}
          title="Elapsed vs target"
        />
      </div>

      <div className="live-stage">
        <section className="focus-pane" aria-label="Current claim">
          <AnimatePresence mode="wait">
            {current && currentMeta ? (
              <motion.div
                key={current.id}
                className="current-block"
                initial={{ opacity: 0, y: 20, filter: 'blur(5px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -16, filter: 'blur(6px)' }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="section-kicker">
                  <span className="latin">{currentMeta.label}</span>
                  <span className="sep">·</span>
                  <span>{currentMeta.hint}</span>
                  {current.priority === 'must' && <span className="must-badge">MUST</span>}
                  {current.status === 'parked' && <span className="park-badge">PARKED</span>}
                </p>
                <h3 className="current-cue">{current.cue}</h3>
                {current.detail && current.detail !== current.cue && (
                  <p className="section-hint">{current.detail}</p>
                )}
                <div className="focus-actions">
                  {current.status === 'open' || current.status === 'parked' ? (
                    <>
                      <button
                        type="button"
                        className="btn primary lg"
                        onClick={() => onSetStatus(current.id, 'covered')}
                      >
                        Cover <kbd>Space</kbd>
                      </button>
                      {current.status === 'open' && (
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => onSetStatus(current.id, 'parked')}
                        >
                          Park <kbd>P</kbd>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => onSetStatus(current.id, 'skipped')}
                      >
                        Skip <kbd>X</kbd>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => onSetStatus(current.id, 'open')}
                    >
                      Reopen
                    </button>
                  )}
                </div>
                <p className="keys-hint">↑↓ jump · click board to focus</p>
              </motion.div>
            ) : (
              <motion.div
                key="done"
                className="current-block done-state"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <p className="section-kicker">
                  <span className="latin">Board clear</span>
                </p>
                <h3 className="current-cue">
                  {openMust.length === 0 ? 'All must-hits covered.' : 'No open points left.'}
                </h3>
                <p className="section-hint">Reset for another take, or go back to reshape the rundown.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside className="board" aria-label="Full claim board" ref={boardRef}>
          <div className="board-head">
            <p className="upcoming-label">Claim board</p>
            {parked.length > 0 && (
              <span className="parked-count">{parked.length} parked</span>
            )}
          </div>
          <div className="board-scroll">
            {SEGMENT_ORDER.map((segId) => {
              const rows = outline.points.filter((p) => p.segmentId === segId)
              if (rows.length === 0) return null
              const meta = segmentMeta(segId)
              const openInSeg = rows.filter((p) => p.status === 'open').length
              return (
                <div key={segId} className="board-seg">
                  <div className="board-seg-label">
                    <span>{meta.label}</span>
                    <span className="seg-count">
                      {rows.length - openInSeg}/{rows.length}
                    </span>
                  </div>
                  <ul>
                    {rows.map((p) => (
                      <BoardRow
                        key={p.id}
                        point={p}
                        active={p.id === focusId}
                        onFocus={onFocus}
                        onCover={() => onSetStatus(p.id, 'covered')}
                      />
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </aside>
      </div>

      {lateShow && openMust.length > 0 && (
        <div className="must-strip" role="status">
          <span className="must-strip-label">Open must-hits</span>
          <div className="must-strip-items">
            {openMust.map((p) => (
              <button
                key={p.id}
                type="button"
                className={p.id === focusId ? 'on' : ''}
                onClick={() => onFocus(p.id)}
              >
                {p.cue}
              </button>
            ))}
          </div>
        </div>
      )}

      <footer className="live-footer">
        <div className={`listen-pill ${listening ? 'hot' : ''}`}>
          <span className={`mic-dot ${listening ? 'on' : ''}`} aria-hidden />
          <span>{listening ? 'Ear open (auto-cover on)' : 'Manual cover — mic optional'}</span>
          {lastMatchScore != null && listening && (
            <span className="match-score">match {(lastMatchScore * 100).toFixed(0)}%</span>
          )}
        </div>
        <p className="transcript" title={transcriptSnippet}>
          {transcriptSnippet
            ? `“…${transcriptSnippet.slice(-160)}”`
            : speechSupported
              ? 'Transcript appears while listening — Space always works.'
              : 'Tap Cover / use Space — browser STT unavailable.'}
        </p>
        {speechError && <p className="speech-error">{speechError}</p>}
      </footer>
    </div>
  )
}

function BoardRow({
  point,
  active,
  onFocus,
  onCover,
}: {
  point: TalkingPoint
  active: boolean
  onFocus: (id: string) => void
  onCover: () => void
}) {
  return (
    <li
      data-point-id={point.id}
      className={`board-row status-${point.status} ${active ? 'active' : ''} ${point.priority === 'must' ? 'is-must' : ''}`}
    >
      <button type="button" className="board-main" onClick={() => onFocus(point.id)}>
        <span className="status-dot" aria-hidden />
        <span className="board-cue">
          {point.priority === 'must' && <span className="mini-must">!</span>}
          {point.cue}
        </span>
      </button>
      {point.status === 'open' && (
        <button
          type="button"
          className="board-cover"
          title="Mark covered"
          onClick={(e) => {
            e.stopPropagation()
            onCover()
          }}
        >
          ✓
        </button>
      )}
    </li>
  )
}
