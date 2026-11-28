import { motion } from 'framer-motion'
import { SAMPLE_TITLE } from '../data/sampleScript'

interface ScriptIntakeProps {
  title: string
  script: string
  targetMinutes: number
  onTitleChange: (v: string) => void
  onScriptChange: (v: string) => void
  onTargetChange: (v: number) => void
  onLoadSample: () => void
  onStructure: () => void
  structuring: boolean
}

export function ScriptIntake({
  title,
  script,
  targetMinutes,
  onTitleChange,
  onScriptChange,
  onTargetChange,
  onLoadSample,
  onStructure,
  structuring,
}: ScriptIntakeProps) {
  const lineCount = script.trim() ? script.trim().split(/\n/).filter(Boolean).length : 0

  return (
    <div className="intake">
      <header className="intake-hero">
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          Live claim coverage desk
        </motion.p>
        <motion.h1
          className="brand"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.05 }}
        >
          Libcast
        </motion.h1>
        <motion.p
          className="lede"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
        >
          Load the claim stack. Cover points as you hit them. See what’s still open before you close.
        </motion.p>
        <motion.div
          className="hero-actions"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
        >
          <button type="button" className="btn primary" onClick={onLoadSample}>
            Load sample rundown
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              onTitleChange('')
              onScriptChange('')
            }}
          >
            Clear
          </button>
        </motion.div>
      </header>

      <section className="intake-editor" aria-label="Claim intake">
        <div className="intake-row">
          <label className="field grow">
            <span>Working title</span>
            <input
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder={SAMPLE_TITLE}
              autoComplete="off"
            />
          </label>
          <label className="field target-field">
            <span>Show length (min)</span>
            <input
              type="number"
              min={5}
              max={180}
              value={targetMinutes}
              onChange={(e) => onTargetChange(Number(e.target.value) || 20)}
            />
          </label>
        </div>
        <label className="field grow">
          <span>Claim rundown</span>
          <textarea
            value={script}
            onChange={(e) => onScriptChange(e.target.value)}
            placeholder={`# Hook\n- Cold open…\n\n# Claims\n- ! Must-hit thesis\n- Supporting point\n\nPrefix must-hits with ! — or paste a full script.`}
            spellCheck
          />
        </label>
        <div className="intake-bar">
          <p className="meta">
            {lineCount > 0 ? `${lineCount} lines` : 'Paste bullets or a full script'} · `!` = must-hit
          </p>
          <button
            type="button"
            className="btn primary lg"
            disabled={!script.trim() || structuring}
            onClick={onStructure}
          >
            {structuring ? 'Building board…' : 'Open live desk'}
          </button>
        </div>
      </section>

      <p className="intake-foot">
        Segments: Hook → Frame → Claims → Receipts → Counters → Close. Prefer a bullet rundown over a wall of
        prose — you’ll track coverage in real time, not read a teleprompter. Sample: {SAMPLE_TITLE}.
      </p>
    </div>
  )
}
