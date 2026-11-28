import type { SegmentId, SegmentMeta } from './types'

export const SEGMENTS: SegmentMeta[] = [
  { id: 'hook', label: 'Hook', hint: 'Open cold — stake + why tonight' },
  { id: 'frame', label: 'Frame', hint: 'What this is / isn’t about' },
  { id: 'claims', label: 'Claims', hint: 'Core theses you must land' },
  { id: 'receipts', label: 'Receipts', hint: 'Facts, clips, numbers, examples' },
  { id: 'counters', label: 'Counters', hint: 'Steelman + knock down' },
  { id: 'close', label: 'Close', hint: 'Charge, CTA, sign-off' },
]

export const SEGMENT_ORDER: SegmentId[] = SEGMENTS.map((s) => s.id)

export function segmentMeta(id: SegmentId): SegmentMeta {
  return SEGMENTS.find((s) => s.id === id) ?? SEGMENTS[0]
}
