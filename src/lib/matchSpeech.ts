import type { TalkingPoint } from './types'

const STOPWORDS = new Set(
  `a an the and or but if then so as at by for from in into of on to with is are was were
   be been being it this that these those i you we they he she his her our their my your
   me us them not no do does did have has had will would can could should just about very
   also only what which who when where why how all any some there here up out over`.split(
    /\s+/,
  ),
)

export function normalizeSpoken(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function spokenTokens(text: string): string[] {
  return normalizeSpoken(text)
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length > 2 && !STOPWORDS.has(t))
}

function stemish(word: string): string {
  if (word.length <= 4) return word
  return word.replace(/(ing|ed|es|s)$/,'')
}

/**
 * Score how well recent speech covers a talking point.
 * Keyword overlap + soft stemming — robust to paraphrase, not exact string match.
 */
export function scorePointCoverage(point: TalkingPoint, recentSpeech: string): number {
  const spoken = new Set(spokenTokens(recentSpeech).map(stemish))
  if (spoken.size === 0) return 0

  const keys = point.keywords.map(stemish)
  if (keys.length === 0) {
    const cueTokens = spokenTokens(point.cue).map(stemish)
    return overlapRatio(cueTokens, spoken)
  }

  let hits = 0
  for (const k of keys) {
    if (spoken.has(k)) hits += 1
    else {
      // Soft contains for longer stems
      for (const s of spoken) {
        if (s.length > 4 && k.length > 4 && (s.includes(k) || k.includes(s))) {
          hits += 0.7
          break
        }
      }
    }
  }
  const ratio = hits / keys.length
  // Bonus if several distinctive keywords land together
  const distinctive = keys.filter((k) => k.length >= 5)
  let distinctiveHits = 0
  for (const k of distinctive) {
    if ([...spoken].some((s) => s === k || s.includes(k) || k.includes(s))) distinctiveHits++
  }
  const distinctiveBoost =
    distinctive.length >= 2 ? (distinctiveHits / distinctive.length) * 0.25 : 0

  return Math.min(1, ratio + distinctiveBoost)
}

function overlapRatio(a: string[], spoken: Set<string>): number {
  if (a.length === 0) return 0
  let hits = 0
  for (const t of a) {
    if (spoken.has(t)) hits++
  }
  return hits / a.length
}

export interface MatchResult {
  pointId: string | null
  score: number
  /** Prefer completing the current (first incomplete) point when close enough. */
  reason: 'current' | 'lookahead' | 'none'
}

/**
 * Decide whether speech should auto-advance a remaining point.
 * Biases toward the current point; allows mild lookahead for natural speech order.
 */
export function matchSpokenToPoints(
  points: TalkingPoint[],
  recentSpeech: string,
  options?: { threshold?: number; lookahead?: number },
): MatchResult {
  const threshold = options?.threshold ?? 0.42
  const lookahead = options?.lookahead ?? 3
  const remaining = points.filter((p) => !p.done)
  if (remaining.length === 0 || !recentSpeech.trim()) {
    return { pointId: null, score: 0, reason: 'none' }
  }

  const window = remaining.slice(0, lookahead)
  const scored = window.map((p, idx) => ({
    point: p,
    idx,
    score: scorePointCoverage(p, recentSpeech) * (idx === 0 ? 1.15 : 1 - idx * 0.08),
  }))

  scored.sort((a, b) => b.score - a.score)
  const top = scored[0]
  if (!top || top.score < threshold) {
    return { pointId: null, score: top?.score ?? 0, reason: 'none' }
  }

  // Require a slightly higher bar for skipping ahead
  if (top.idx > 0 && top.score < threshold + 0.12) {
    const current = scored.find((s) => s.idx === 0)
    if (current && current.score >= threshold * 0.85) {
      return { pointId: current.point.id, score: current.score, reason: 'current' }
    }
    return { pointId: null, score: top.score, reason: 'none' }
  }

  return {
    pointId: top.point.id,
    score: top.score,
    reason: top.idx === 0 ? 'current' : 'lookahead',
  }
}
