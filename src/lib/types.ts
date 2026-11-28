export type SegmentId =
  | 'hook'
  | 'frame'
  | 'claims'
  | 'receipts'
  | 'counters'
  | 'close'

export type PointStatus = 'open' | 'covered' | 'parked' | 'skipped'
export type PointPriority = 'must' | 'support'

export interface SegmentMeta {
  id: SegmentId
  label: string
  hint: string
}

export interface TalkingPoint {
  id: string
  segmentId: SegmentId
  cue: string
  detail?: string
  keywords: string[]
  priority: PointPriority
  status: PointStatus
}

export interface StructuredOutline {
  title: string
  segments: SegmentMeta[]
  points: TalkingPoint[]
  targetMinutes: number
  source: 'outline' | 'heuristic' | 'llm'
}

export type AppPhase = 'intake' | 'live'
