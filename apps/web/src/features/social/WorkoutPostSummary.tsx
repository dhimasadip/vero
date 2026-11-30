import { Clock3, Dumbbell } from 'lucide-react'
import { dateLabel } from '../../lib/format/dates'
import type { WorkoutSummary } from './socialApi'

export function WorkoutPostSummary({ workout }: { workout: WorkoutSummary }) {
  const { name, day, minutes, completedSets } = workout
  return (
    <div className="workout-post-summary">
      <span className="tile-icon"><Dumbbell size={19} aria-hidden="true" /></span>
      <div>
        <h3>{name}</h3>
        <div className="workout-post-facts">
          <time dateTime={day}>{dateLabel(day, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
          <span><Clock3 size={14} aria-hidden="true" /> {minutes} min</span>
          <span>{completedSets} {completedSets === 1 ? 'set' : 'sets'} completed</span>
        </div>
      </div>
    </div>
  )
}
