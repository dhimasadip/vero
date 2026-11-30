import { ChevronRight, Dumbbell } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Workout } from '../../lib/api/types'
import { dateLabel } from '../../lib/format/dates'
import { num, weight } from '../../lib/format/numbers'

export function WorkoutRow({ item, unit }: { item: Workout; unit: 'kg' | 'lb' }) {
  const { metrics } = item
  return <Link className="workout-row" to={'/workouts/' + item.id}>
    <span className="row-icon"><Dumbbell size={18} /></span>
    <span className="row-title"><strong>{item.name}</strong><small>{dateLabel(item.day)} <span>·</span> {metrics.minutes} min <span>·</span> {metrics.sets} working sets</small></span>
    <span className="row-volume">{num(weight(metrics.volume, unit))} {unit}</span>
    <ChevronRight className="row-arrow" size={17} />
  </Link>
}
