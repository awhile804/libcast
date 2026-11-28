import { SEGMENTS, SEGMENT_ORDER } from './segments'
import type {
  PointPriority,
  SegmentId,
  StructuredOutline,
  TalkingPoint,
} from './types'

const STOPWORDS = new Set(
  `a an the and or but if then so as at by for from in into of on onto to with without
   is are was were be been being it this that these those i you we they he she his her
   our their my your me us them not no yes do does did doing done have has had having
   will would can could should may might must about just than too very also only own
   what which who whom when where why how all any each few more most other some such
   there here up down out over under again further once because while during before
   after above below between through against until`.split(/\s+/),
)

const SEGMENT_CUES: Record<SegmentId, string[]> = {
  hook: ['welcome', 'tonight', 'friends', 'listen', 'open', 'cold', 'stake', 'want', 'talk'],
  frame: ['map', 'argument', 'claiming', 'not claiming', 'frame', 'point is', 'roadmap', 'about'],
  claims: ['claim', 'thesis', 'because', 'power', 'gatekeep', 'window', 'institutions', 'core'],
  receipts: [
    'evidence',
    'consider',
    'example',
    'watched',
    'data',
    'proof',
    'pandemic',
    'crime',
    'elections',
    'show',
  ],
  counters: [
    'counter',
    'people say',
    'others say',
    'objection',
    'fine',
    'but when',
    'reply',
    'against',
    'temptation',
  ],
  close: ['leave us', 'demand', 'support', 'defend', 'teach', 'close', 'thanks', 'next week', 'refuse'],
}

const HEADING_TO_SEGMENT: Record<string, SegmentId> = {
  hook: 'hook',
  open: 'hook',
  opening: 'hook',
  frame: 'frame',
  roadmap: 'frame',
  thesis: 'claims',
  claim: 'claims',
  claims: 'claims',
  case: 'claims',
  receipt: 'receipts',
  receipts: 'receipts',
  evidence: 'receipts',
  proof: 'receipts',
  counter: 'counters',
  counters: 'counters',
  rebuttal: 'counters',
  close: 'close',
  closer: 'close',
  cta: 'close',
  peroratio: 'close',
  exordium: 'hook',
  narratio: 'frame',
  partitio: 'frame',
  confirmatio: 'claims',
  refutatio: 'counters',
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length > 2 && !STOPWORDS.has(t))
}

export function toCue(sentence: string, maxWords = 14): string {
  let s = sentence.replace(/\s+/g, ' ').trim()
  s = s.replace(/^(and|so|but|now|then|well|look|here|friends[, ]*)\s+/i, '')
  const cut = s.split(/[—;:]/)[0]?.trim() || s
  const words = cut.replace(/[.!?]+$/, '').split(/\s+/)
  if (words.length <= maxWords) return words.join(' ')
  return `${words.slice(0, maxWords).join(' ')}…`
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 28)
}

function scoreSegment(sentence: string, segmentId: SegmentId, index: number, total: number): number {
  const lower = sentence.toLowerCase()
  const tokens = new Set(tokenize(sentence))
  let score = 0
  for (const cue of SEGMENT_CUES[segmentId]) {
    if (cue.includes(' ')) {
      if (lower.includes(cue)) score += 3
    } else if (tokens.has(cue) || lower.includes(cue)) {
      score += 2
    }
  }
  const band = index / Math.max(total - 1, 1)
  const expected = SEGMENT_ORDER.indexOf(segmentId) / (SEGMENT_ORDER.length - 1)
  score += (1 - Math.abs(band - expected)) * 7
  return score
}

function assignSegment(sentence: string, index: number, total: number): SegmentId {
  let best: SegmentId = 'hook'
  let bestScore = -Infinity
  for (const id of SEGMENT_ORDER) {
    const s = scoreSegment(sentence, id, index, total)
    if (s > bestScore) {
      bestScore = s
      best = id
    }
  }
  return best
}

function extractTitle(script: string, fallback: string): string {
  const firstLine = script.split('\n').map((l) => l.trim()).find(Boolean) ?? ''
  if (firstLine.length > 8 && firstLine.length < 90 && !/[.!?]$/.test(firstLine) && !/^[-*!]/.test(firstLine)) {
    return firstLine.replace(/^#+\s*/, '')
  }
  return fallback
}

function keywordsFrom(cue: string, detail?: string): string[] {
  const keywords = tokenize(cue).slice(0, 8)
  if (detail) {
    for (const t of tokenize(detail)) {
      if (keywords.length >= 12) break
      if (!keywords.includes(t)) keywords.push(t)
    }
  }
  return keywords
}

function looksLikeOutline(text: string): boolean {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length < 3) return false
  const bulletish = lines.filter((l) =>
    /^([-*!]|\d+[.)]|#{1,3}\s|\[.?\])/.test(l) || l.length < 110,
  ).length
  const longProse = lines.filter((l) => l.length > 140).length
  return bulletish / lines.length >= 0.55 && longProse <= lines.length * 0.25
}

function parseHeadingSegment(line: string): SegmentId | null {
  const cleaned = line
    .replace(/^#+\s*/, '')
    .replace(/[:：]\s*$/, '')
    .trim()
    .toLowerCase()
  for (const [key, id] of Object.entries(HEADING_TO_SEGMENT)) {
    if (cleaned === key || cleaned.startsWith(`${key} `) || cleaned.includes(key)) {
      return id
    }
  }
  return null
}

function parseOutlineLine(raw: string): { must: boolean; text: string } | null {
  let line = raw.trim()
  if (!line || /^#{1,3}\s/.test(line)) return null
  // Strip list markers first so "! must-hit" after a dash still counts
  line = line.replace(/^[-*•]\s+/, '').replace(/^\d+[.)]\s+/, '').trim()

  let must = false
  if (/^!\s+/.test(line) || /^!\s*/.test(line) && line.startsWith('!')) {
    must = true
    line = line.replace(/^!\s*/, '').trim()
  }
  if (/^\[!\]|^\(must\)/i.test(line)) {
    must = true
    line = line.replace(/^\[!\]\s*|^\(must\)\s*/i, '').trim()
  }
  // Only treat MUST as a marker when it leads the line (not mid-sentence "must host")
  if (/^MUST\b[:\s-]*/i.test(line)) {
    must = true
    line = line.replace(/^MUST\b[:\s-]*/i, '').trim()
  }
  if (line.length < 3) return null
  return { must, text: line }
}

function structureFromOutline(
  script: string,
  options?: { title?: string; targetMinutes?: number },
): StructuredOutline {
  const lines = script.split('\n')
  const title = options?.title?.trim() || extractTitle(script, 'Untitled monologue')
  let segmentId: SegmentId = 'claims'
  const points: TalkingPoint[] = []
  let i = 0

  for (const raw of lines) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    if (/^#{1,3}\s/.test(trimmed) || /^[A-Z][A-Za-z ]{2,24}:?\s*$/.test(trimmed)) {
      const mapped = parseHeadingSegment(trimmed)
      if (mapped) {
        segmentId = mapped
        continue
      }
    }
    const parsed = parseOutlineLine(trimmed)
    if (!parsed) continue
    // Skip title-like first line if it matches title
    if (i === 0 && parsed.text.toLowerCase() === title.toLowerCase()) {
      i++
      continue
    }
    // Keep outline cues whole — hosts wrote them short on purpose (don't split on :)
    const words = parsed.text.replace(/\s+/g, ' ').trim().split(/\s+/)
    const cue = words.length <= 18 ? words.join(' ') : `${words.slice(0, 18).join(' ')}…`
    let priority: PointPriority = 'support'
    if (parsed.must) priority = 'must'
    else if (segmentId === 'claims' || segmentId === 'close') priority = 'must'

    points.push({
      id: `o-${i}`,
      segmentId,
      cue,
      detail: parsed.text.length > cue.length + 4 ? parsed.text : undefined,
      keywords: keywordsFrom(cue, parsed.text),
      priority,
      status: 'open',
    })
    i++
  }

  // Ensure at least a few must-hits exist
  if (points.length > 0 && !points.some((p) => p.priority === 'must')) {
    for (const p of points.slice(0, Math.min(4, points.length))) p.priority = 'must'
  }

  return {
    title,
    segments: SEGMENTS,
    points,
    targetMinutes: options?.targetMinutes ?? 20,
    source: 'outline',
  }
}

function structureFromProse(
  script: string,
  options?: { title?: string; targetMinutes?: number },
): StructuredOutline {
  const cleaned = script.trim()
  const sentences = splitSentences(cleaned)
  const title = options?.title?.trim() || extractTitle(cleaned, 'Untitled monologue')

  if (sentences.length === 0) {
    return {
      title,
      segments: SEGMENTS,
      points: [],
      targetMinutes: options?.targetMinutes ?? 20,
      source: 'heuristic',
    }
  }

  const raw = sentences.map((sentence, index) => ({
    sentence,
    segmentId: assignSegment(sentence, index, sentences.length),
  }))

  for (let i = 1; i < raw.length - 1; i++) {
    if (raw[i - 1].segmentId === raw[i + 1].segmentId && raw[i].segmentId !== raw[i - 1].segmentId) {
      raw[i].segmentId = raw[i - 1].segmentId
    }
  }

  if (sentences.length >= 8) {
    const present = new Set(raw.map((r) => r.segmentId))
    for (const id of SEGMENT_ORDER) {
      if (present.has(id)) continue
      const targetBand = SEGMENT_ORDER.indexOf(id) / (SEGMENT_ORDER.length - 1)
      const idx = Math.min(raw.length - 1, Math.max(0, Math.round(targetBand * (raw.length - 1))))
      raw[idx].segmentId = id
      present.add(id)
    }
  }

  const points: TalkingPoint[] = []
  const seenCues = new Set<string>()
  const perSeg: Partial<Record<SegmentId, number>> = {}

  for (let i = 0; i < raw.length; i++) {
    const { sentence, segmentId } = raw[i]
    const cue = toCue(sentence)
    const key = cue.toLowerCase()
    if (seenCues.has(key)) continue
    const count = perSeg[segmentId] ?? 0
    if (count >= 5 && sentences.length > 18) continue
    seenCues.add(key)
    perSeg[segmentId] = count + 1

    const priority: PointPriority =
      segmentId === 'claims' || segmentId === 'close' || (segmentId === 'counters' && count < 2)
        ? 'must'
        : 'support'

    points.push({
      id: `p-${i}-${segmentId}`,
      segmentId,
      cue,
      detail: sentence,
      keywords: keywordsFrom(cue, sentence),
      priority,
      status: 'open',
    })
  }

  return {
    title,
    segments: SEGMENTS,
    points,
    targetMinutes: options?.targetMinutes ?? 20,
    source: 'heuristic',
  }
}

/**
 * Build a live claim board from an outline (preferred) or prose monologue.
 * Outline tips: headings Hook/Frame/Claims/… ; prefix must-hits with `!` or `MUST`.
 */
export function structureScript(
  script: string,
  options?: { title?: string; targetMinutes?: number },
): StructuredOutline {
  const cleaned = script.trim()
  if (!cleaned) {
    return {
      title: options?.title?.trim() || 'Untitled monologue',
      segments: SEGMENTS,
      points: [],
      targetMinutes: options?.targetMinutes ?? 20,
      source: 'outline',
    }
  }
  if (looksLikeOutline(cleaned)) return structureFromOutline(cleaned, options)
  return structureFromProse(cleaned, options)
}

export async function structureScriptWithLlm(
  script: string,
  apiKey?: string,
): Promise<StructuredOutline | null> {
  if (!apiKey) return null
  void script
  return null
}
