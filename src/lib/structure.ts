import { ORATORY_SECTIONS, SECTION_ORDER } from './oratory'
import type { SectionId, StructuredOutline, TalkingPoint } from './types'

const STOPWORDS = new Set(
  `a an the and or but if then so as at by for from in into of on onto to with without
   is are was were be been being it this that these those i you we they he she his her
   our their my your me us them not no yes do does did doing done have has had having
   will would can could should may might must about just than too very also only own
   what which who whom when where why how all any each few more most other some such
   there here up down out over under again further once because while during before
   after above below between through against until`.split(/\s+/),
)

const SECTION_CUES: Record<SectionId, string[]> = {
  exordium: [
    'welcome',
    'tonight',
    'friends',
    'listen',
    'ask',
    'want',
    'talk',
    'quieter',
    'louder',
    'microphone',
    'opening',
  ],
  narratio: [
    'story',
    'decade',
    'pattern',
    'platforms',
    'consolidated',
    'guidelines',
    'shadow',
    'learned',
    'happened',
    'first',
    'then',
    'history',
  ],
  partitio: [
    'map',
    'argument',
    'claiming',
    'claim',
    'not claiming',
    'sharper',
    'roadmap',
    'further',
    'point is',
    'three',
    'two parts',
  ],
  confirmatio: [
    'evidence',
    'consider',
    'pandemic',
    'scientists',
    'crime',
    'elections',
    'example',
    'watched',
    'because',
    'show',
    'proof',
    'data',
  ],
  refutatio: [
    'counter',
    'people say',
    'others say',
    'fine',
    'but when',
    'objection',
    'misinformation',
    'civility',
    'against',
    'temptation',
    'reply',
  ],
  peroratio: [
    'where does',
    'leave us',
    'demand',
    'support',
    'defend',
    'teach',
    'close',
    'liberty',
    'thanks',
    'next week',
    'refuse',
    'practice',
  ],
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 28)
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length > 2 && !STOPWORDS.has(t))
}

/** Compress a sentence into a short speaking cue. */
export function toCue(sentence: string, maxWords = 12): string {
  let s = sentence.replace(/\s+/g, ' ').trim()
  s = s.replace(/^(and|so|but|now|then|well|look|here|friends[, ]*)\s+/i, '')
  // Prefer clause before em-dash or semicolon
  const cut = s.split(/[—;:]/)[0]?.trim() || s
  const words = cut.replace(/[.!?]+$/, '').split(/\s+/)
  if (words.length <= maxWords) return words.join(' ')
  return `${words.slice(0, maxWords).join(' ')}…`
}

function scoreSection(sentence: string, sectionId: SectionId, index: number, total: number): number {
  const lower = sentence.toLowerCase()
  const tokens = new Set(tokenize(sentence))
  let score = 0
  for (const cue of SECTION_CUES[sectionId]) {
    if (cue.includes(' ')) {
      if (lower.includes(cue)) score += 3
    } else if (tokens.has(cue) || lower.includes(cue)) {
      score += 2
    }
  }
  // Strong positional prior across the six classical parts
  const band = index / Math.max(total - 1, 1)
  const expected = SECTION_ORDER.indexOf(sectionId) / (SECTION_ORDER.length - 1)
  const proximity = 1 - Math.abs(band - expected)
  score += proximity * 7
  return score
}

function assignSection(sentence: string, index: number, total: number): SectionId {
  let best: SectionId = 'exordium'
  let bestScore = -Infinity
  for (const id of SECTION_ORDER) {
    const s = scoreSection(sentence, id, index, total)
    if (s > bestScore) {
      bestScore = s
      best = id
    }
  }
  return best
}

function extractTitle(script: string, fallback: string): string {
  const firstLine = script.split('\n').map((l) => l.trim()).find(Boolean) ?? ''
  if (firstLine.length > 8 && firstLine.length < 90 && !/[.!?]$/.test(firstLine)) {
    return firstLine
  }
  return fallback
}

/**
 * Heuristic Ciceronian structuring — no API key required.
 * Splits into sentences, assigns classical sections, compresses to cues.
 */
export function structureScript(
  script: string,
  options?: { title?: string },
): StructuredOutline {
  const cleaned = script.trim()
  const sentences = splitSentences(cleaned)
  const title = options?.title?.trim() || extractTitle(cleaned, 'Untitled monologue')

  if (sentences.length === 0) {
    return {
      title,
      sections: ORATORY_SECTIONS,
      points: [],
      source: 'heuristic',
    }
  }

  // Assign sections, then smooth so each section is contiguous-ish
  const raw = sentences.map((sentence, index) => ({
    sentence,
    sectionId: assignSection(sentence, index, sentences.length),
  }))

  // Light smoothing: if a singleton section sits between neighbors of the same id, flip it
  for (let i = 1; i < raw.length - 1; i++) {
    if (raw[i - 1].sectionId === raw[i + 1].sectionId && raw[i].sectionId !== raw[i - 1].sectionId) {
      raw[i].sectionId = raw[i - 1].sectionId
    }
  }

  // Ensure every classical section appears at least once when we have enough sentences
  if (sentences.length >= 8) {
    const present = new Set(raw.map((r) => r.sectionId))
    for (const id of SECTION_ORDER) {
      if (present.has(id)) continue
      const targetBand = SECTION_ORDER.indexOf(id) / (SECTION_ORDER.length - 1)
      const idx = Math.min(
        raw.length - 1,
        Math.max(0, Math.round(targetBand * (raw.length - 1))),
      )
      raw[idx].sectionId = id
      present.add(id)
    }
  }

  // Deduplicate near-identical cues; keep density reasonable per section
  const points: TalkingPoint[] = []
  const seenCues = new Set<string>()
  const perSectionCount: Partial<Record<SectionId, number>> = {}

  for (let i = 0; i < raw.length; i++) {
    const { sentence, sectionId } = raw[i]
    const cue = toCue(sentence)
    const key = cue.toLowerCase()
    if (seenCues.has(key)) continue
    const count = perSectionCount[sectionId] ?? 0
    // Cap density so the tablet stays scannable
    if (count >= 5 && sentences.length > 18) continue
    seenCues.add(key)
    perSectionCount[sectionId] = count + 1
    const keywords = tokenize(cue).slice(0, 8)
    // Boost with a few content words from the full sentence
    for (const t of tokenize(sentence)) {
      if (keywords.length >= 12) break
      if (!keywords.includes(t)) keywords.push(t)
    }
    points.push({
      id: `p-${i}-${sectionId}`,
      sectionId,
      cue,
      keywords,
      done: false,
    })
  }

  return {
    title,
    sections: ORATORY_SECTIONS,
    points,
    source: 'heuristic',
  }
}

/** Optional LLM path — unused without a key; kept for graceful extension. */
export async function structureScriptWithLlm(
  script: string,
  apiKey?: string,
): Promise<StructuredOutline | null> {
  if (!apiKey) return null
  // Intentionally unimplemented in the offline-first build.
  // Callers should fall back to structureScript().
  void script
  return null
}
