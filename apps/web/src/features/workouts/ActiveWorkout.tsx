import { Link } from 'react-router-dom'

import { useApp } from '../../app/AppProvider'
import { Empty, Heading } from '../../components/ui'

import { WorkoutEditor } from './WorkoutEditor'

export { WorkoutDetail } from './WorkoutDetail'

export function ActiveWorkout() {
  const {data} = useApp()
  const item=data.workouts.find(w=>w.status!=='complete')
  if (!item) return <div className="page stack"><Heading title="Workout" back="/workouts"/><Empty title="No workout in progress" detail="Open Workouts to choose a template or start an empty session." action={<Link className="button primary" to="/workouts">Go to workouts</Link>}/></div>
  return <WorkoutEditor key={item.id} item={item}/>
}
