import { Link } from 'react-router-dom'
import { Modal } from '../../components/ui'
import type { PlanDay } from '../../lib/api/types'
import type { Scheduled } from '../programs/schedule'
import { useStartWorkout } from './useStartWorkout'

interface StartWorkoutDialogProps {
  scheduled?: Scheduled
  suggested?: PlanDay
  optional: boolean
  close: () => void
}

export function StartWorkoutDialog({ scheduled, suggested, optional, close }: StartWorkoutDialogProps) {
  const start = useStartWorkout()
  const plan = scheduled?.plan ?? suggested
  function startSelected() {
    close()
    start(plan, scheduled)
  }
  function startBlank() {
    close()
    start()
  }
  return <Modal title="Start Workout" close={close}>
    {plan && <div className="panel content-card form-stack">
      <div>
        <p className="muted">{scheduled ? 'Scheduled today · ' + scheduled.programName : optional ? 'Optional today · Suggested for you' : 'Suggested for today'}</p>
        <h3>{plan.name}</h3>
        <p className="muted">{plan.movements.length} {plan.movements.length === 1 ? 'exercise' : 'exercises'} · {scheduled ? '' : 'About '}{plan.minutes} min</p>
      </div>
      <ul className="start-workout-exercises">
        {plan.movements.map(move => <li className="list-line" key={move.id}>
          <span>{move.exercise.name}</span><strong>{move.target} {move.target === 1 ? 'set' : 'sets'}</strong>
        </li>)}
      </ul>
      <button type="button" className="button primary wide" onClick={startSelected}>
        {scheduled ? 'Start scheduled workout' : 'Start suggested workout'}
      </button>
    </div>}
    {!plan && <p className="muted">There’s no workout suggestion for today. Start with your own exercises or choose a template.</p>}
    <div className="quick-actions">
      <button type="button" className={'button ' + (plan ? 'secondary' : 'primary')} onClick={startBlank}>Build my own</button>
      <Link className="button secondary" to="/workouts#templates" onClick={close}>Browse templates</Link>
    </div>
  </Modal>
}
