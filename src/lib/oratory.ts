import type { OratorySectionMeta, SectionId } from './types'

export const ORATORY_SECTIONS: OratorySectionMeta[] = [
  {
    id: 'exordium',
    latin: 'Exordium',
    title: 'Opening',
    hint: 'Hook the room; name the stake',
  },
  {
    id: 'narratio',
    latin: 'Narratio',
    title: 'The story',
    hint: 'Lay out the facts as you see them',
  },
  {
    id: 'partitio',
    latin: 'Partitio',
    title: 'Roadmap',
    hint: 'Show the path of the argument',
  },
  {
    id: 'confirmatio',
    latin: 'Confirmatio',
    title: 'Case',
    hint: 'Prove it with evidence and examples',
  },
  {
    id: 'refutatio',
    latin: 'Refutatio',
    title: 'Rebuttal',
    hint: 'Meet the strongest objections',
  },
  {
    id: 'peroratio',
    latin: 'Peroratio',
    title: 'Close',
    hint: 'Charge the listener; leave the line',
  },
]

export const SECTION_ORDER: SectionId[] = ORATORY_SECTIONS.map((s) => s.id)

export function sectionMeta(id: SectionId): OratorySectionMeta {
  return ORATORY_SECTIONS.find((s) => s.id === id) ?? ORATORY_SECTIONS[0]
}
