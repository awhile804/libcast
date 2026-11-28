export type SectionId =
  | 'exordium'
  | 'narratio'
  | 'partitio'
  | 'confirmatio'
  | 'refutatio'
  | 'peroratio'

export interface OratorySectionMeta {
  id: SectionId
  latin: string
  title: string
  hint: string
}

export interface TalkingPoint {
  id: string
  sectionId: SectionId
  cue: string
  keywords: string[]
  done: boolean
}

export interface StructuredOutline {
  title: string
  sections: OratorySectionMeta[]
  points: TalkingPoint[]
  source: 'heuristic' | 'llm'
}

export type AppPhase = 'intake' | 'live'
