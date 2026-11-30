import { useState } from 'react'
import { ScanLine } from 'lucide-react'
import { muscleNames } from './muscles'
import type { Exercise, Metrics } from '../lib/api/types'
import { Modal } from './ui'

// Original vector artwork. IDs match the exercise catalog taxonomy, independent of drawing coordinates.
type Segment = [string, string]
const arm: Segment[] = [
  ['side-delts', 'M53 45c-12-4-20 5-22 18l4 13 9-3 7-10Z'],
  ['forearms', 'M33 111c-5 3-8 12-10 23l-4 19 5 3 9-15 8-21-1-10Z'],
]
const front: Segment[] = [
  ...arm,
  ['front-delts', 'M51 47c-6 1-10 7-11 15l5 12 9-8 4-16Z'],
  ['chest', 'M55 50c10-3 19 1 24 6v23c-9 4-23 1-29-4l4-9Z'],
  ['biceps', 'M46 75c-7-1-13 5-13 14l1 17 7 5 6-8 4-20Z'],
  ['forearms', 'M41 110l-5 16-8 18-3 9 4 2 12-19 4-20Z'],
  ['abs', 'M68 83l11 1v15l-11-2-3-9Zm0 17 11 2v12l-10-2-3-9Zm1 15 10 2v29l-5-5-5-14Z'],
  ['obliques', 'M55 81l8 5 1 21 5 25-8 5-6-13-2-22Z'],
  ['quads', 'M60 137l10 8 8 11-5 18-4 29-5 10-7-8-5-23 1-26Z M69 207l6-31 3-9v24l-4 15-4 8Z'],
  ['calves', 'M54 219l7 3 2 14-2 15-3 13-3-13-4-21Z M66 219l7-4 1 12-7 24-3-12Z'],
]
const back: Segment[] = [
  ...arm,
  ['traps', 'M75 35l4 2v58l-8-9-1-19-14-15 3-7 9 1Z'],
  ['rear-delts', 'M50 47c-8 2-12 9-12 17l7 13 12-9 4-9Z'],
  ['triceps', 'M47 74c-7 0-13 6-13 16l1 16 7 5 7-12 2-17Z'],
  ['lats', 'M54 69l13 0 5 18 3 17-4 18-10-4-5-13-6-18Z'],
  ['erectors', 'M75 92l4 5v45l-10-7 2-14Z'],
  ['obliques', 'M54 98l7 17 8 8-4 14-10-4-2-14Z'],
  ['glutes', 'M56 136l8-1 15 11v17l-8 8-16-6-3-11Z'],
  ['hamstrings', 'M55 170l15 4 8-7-2 16-5 25-7 6-7-11-4-23Z M63 178l3 25 4 5 3-24Z'],
  ['calves', 'M56 217l8 4 4-2 5 1-4 20-5 15-3 5-6-15-3-14Z'],
]
const outline = 'M80 6c-9 0-12 7-12 16l3 11-2 8-16 5c-13-4-21 5-24 18l2 12-2 15 1 18c-6 7-9 22-12 39l-8 10-2 14 3 1 5-10 1 10 3 1 4-9 6-7 2-9 12-27 3-20 4-11 1 27 5 14-5 18-2 24 5 24 4 13-6 19 3 18 4 20-7 8-4 6c3 6 14 2 22 0l3-9-2-8 6-24 3-18-2-13 4-24'
export function AnatomyFigure({ side, metric, exercise, selected, choose, recovery }: {
  side: 'front' | 'back'; metric: Metrics; exercise?: Exercise; selected?: string; choose?: (id: string) => void; recovery?: Record<string, number>
}) {
  const regions = side === 'front' ? front : back
  const fill = (id: string) => {
    if (exercise) return exercise.primary.includes(id) ? 'an-primary' : exercise.secondary.includes(id) ? 'an-secondary' : 'an-neutral'
    if (recovery) return recovery[id] === undefined ? 'an-neutral' : recovery[id] > 1 ? 'an-secondary' : 'an-low'
    const count = metric.muscles[id]
    return !count?.direct ? count?.secondary ? 'an-involved' : 'an-neutral' : count.direct < 4 ? 'an-low' : count.direct < 7 ? 'an-mid' : 'an-high'
  }
  return <svg className="anatomy-figure" viewBox="0 0 160 288" role={choose ? 'group' : 'img'} aria-label={side === 'front' ? 'Front muscle map' : 'Back muscle map'}>
    <path d={outline + ' L80 189 L80 6Z'} className="an-outline" />
    <path d={outline + ' L80 189 L80 6Z'} className="an-outline" transform="translate(160 0) scale(-1 1)" />
    <path d="M74 23c-1-6 3-15 6-15 3 0 7 9 6 15l-2 11-4 4-4-4Z M75 40l5 4 5-4 2 8-7 6-7-6Z" className="an-feature" />
    {[false,true].map(mirror => <g key={String(mirror)} transform={mirror ? 'translate(160 0) scale(-1 1)' : undefined}>
      {regions.map(([id,d],i) => <path key={i} d={d} className={'an-region ' + fill(id) + (selected === id ? ' an-selected' : '')}
        aria-label={choose && !mirror && regions.findIndex(([key]) => key === id) === i ? muscleNames[id] : undefined} role={choose && !mirror && regions.findIndex(([key]) => key === id) === i ? 'button' : undefined} aria-hidden={mirror || regions.findIndex(([key]) => key === id) !== i ? true : undefined} tabIndex={choose && !mirror && regions.findIndex(([key]) => key === id) === i ? 0 : undefined}
        onClick={choose ? () => choose(id) : undefined} onKeyDown={choose ? (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choose(id) } } : undefined} />)}
    </g>)}
  </svg>
}

export function Anatomy({ metric, exercise, label = 'Actual training load', recovery, compact = false }: {
  metric: Metrics; exercise?: Exercise; label?: string; recovery?: Record<string, number>; compact?: boolean
}) {
  const [side,setSide] = useState<'front' | 'back'>('front')
  const [selected,setSelected] = useState('')
  const count = metric.muscles[selected]
  const active = Object.keys(muscleNames).sort((a,b) => (metric.muscles[b]?.direct ?? 0) - (metric.muscles[a]?.direct ?? 0) || (metric.muscles[b]?.secondary ?? 0) - (metric.muscles[a]?.secondary ?? 0))
  const groups = compact ? active.filter(k => metric.muscles[k]).slice(0,4) : active
  const legend = exercise ? [['an-primary','Primary'],['an-secondary','Secondary'],['an-neutral','Untargeted']] : recovery ? [['an-low','Mild or none'],['an-secondary','Moderate or high'],['an-neutral','Unknown']] : [['an-neutral','0'],['an-low','1–3'],['an-mid','4–6'],['an-high','7+'],['an-involved','Secondary']]
  return <div className={'anatomy ' + (compact ? 'anatomy-compact' : '')}>
    <div className="anatomy-head"><span><ScanLine size={16} />{exercise ? 'Exercise targets' : label}</span><div className="segment"><button type="button" aria-pressed={side==='front'} onClick={() => setSide('front')}>Front</button><button type="button" aria-pressed={side==='back'} onClick={() => setSide('back')}>Back</button></div></div>
    <div className="anatomy-content">
      <AnatomyFigure side={side} metric={metric} exercise={exercise} selected={selected} choose={setSelected} recovery={recovery} />
      <div className="anatomy-list" aria-label="Muscle groups">
        {groups.map(k => <button type="button" key={k} onClick={() => setSelected(k)}><span>{muscleNames[k]}</span>
          <small>{exercise ? exercise.primary.includes(k) ? 'Primary' : exercise.secondary.includes(k) ? 'Secondary' : 'Untargeted' : recovery ? recovery[k] === undefined ? 'Unknown' : ['None','Mild','Moderate','Severe'][recovery[k]] : (metric.muscles[k]?.direct ?? 0) + ' direct' + (metric.muscles[k]?.secondary ? ' · +' + metric.muscles[k].secondary : '')}</small></button>)}
        {groups.length===0 && <p>Log working sets to see the muscles you’ve trained.</p>}
      </div>
    </div>
    <div className="anatomy-legend" aria-label="Heatmap legend">{!exercise && !recovery && <span>Direct sets</span>}{legend.map(([tone,text]) => <span key={text}><i className={tone} />{text}</span>)}</div>
    {!exercise && !recovery && metric.sets>metric.mapped && <p className="muted">{metric.sets-metric.mapped} sets have no muscle mapping.</p>}
    {selected && <Modal title={muscleNames[selected]} close={() => setSelected('')}>
      <p className="muted">{exercise ? exercise.name : label}</p>
      {exercise ? <p>{exercise.primary.includes(selected) ? 'Primary target' : exercise.secondary.includes(selected) ? 'Secondary target' : 'Untargeted'}</p> : recovery ? <p>Reported soreness · {recovery[selected] === undefined ? 'Unknown' : ['None','Mild','Moderate','Severe'][recovery[selected]]}</p> :
        <><div className="two-cols"><div className="mini-stat"><strong>{count?.direct ?? 0}</strong><small>Direct sets</small></div><div className="mini-stat"><strong>{count?.secondary ?? 0}</strong><small>Secondary sets</small></div></div>
        <h3>Contributing exercises</h3>{Object.entries(count?.exercises ?? {}).map(([name,n]) => <p className="list-line" key={name}>{name}<strong>{n}</strong></p>)}
        {!count && <p className="muted">No recorded involvement for this period.</p>}</>}
    </Modal>}
  </div>
}
