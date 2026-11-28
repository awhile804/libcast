import { motion } from 'framer-motion'
import { SAMPLE_TITLE } from '../data/sampleScript'

interface ScriptIntakeProps {
  title: string
  script: string
  onTitleChange: (v: string) => void
  onScriptChange: (v: string) => void
  onLoadSample: () => void
  onStructure: () => void
  structuring: boolean
}

export function ScriptIntake({
  title,
  script,
  onTitleChange,
  onScriptChange,
  onLoadSample,
  onStructure,
  structuring,
}: ScriptIntakeProps) {
  const wordCount = script.trim() ? script.trim().split(/\s+/).length : 0

  return (
    <div className="intake">
      <header className="intake-hero">
        <motion.p
          className="eyebrow"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          Live monologue desk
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
          Draft the monologue. Structure it Ciceronian. Speak from cues — not a teleprompter.
        </motion.p>
        <motion.div
          className="hero-actions"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
        >
          <button type="button" className="btn primary" onClick={onLoadSample}>
            Load sample episode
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

      <section className="intake-editor" aria-label="Script intake">
        <label className="field">
          <span>Working title</span>
          <input
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={SAMPLE_TITLE}
            autoComplete="off"
          />
        </label>
        <label className="field grow">
          <span>Monologue script</span>
          <textarea
            value={script}
            onChange={(e) => onScriptChange(e.target.value)}
            placeholder="Paste your full monologue here…"
            spellCheck
          />
        </label>
        <div className="intake-bar">
          <p className="meta">
            {wordCount > 0 ? `${wordCount} words` : 'Paste or load a sample'} · cues stay short on purpose
          </p>
          <button
            type="button"
            className="btn primary lg"
            disabled={!script.trim() || structuring}
            onClick={onStructure}
          >
            {structuring ? 'Structuring…' : 'Structure talking points'}
          </button>
        </div>
      </section>

      <p className="intake-foot">
        Classical pass: Exordium → Narratio → Partitio → Confirmatio → Refutatio → Peroratio. Runs on-device —
        no API key required. Sample text is a fictional Libcast-style monologue ({SAMPLE_TITLE}).
      </p>
    </div>
  )
}
