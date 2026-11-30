import { useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProvider'
import type { PlanDay } from '../../lib/api/types'
import type { Scheduled } from '../programs/schedule'
import { createWorkout } from './drafts'

export function useStartWorkout() {
  const {data, workout} = useApp()
  const navigate = useNavigate()
  const active = data.workouts.find(w => w.status !== 'complete')
  return (plan?: PlanDay, scheduled?: Scheduled) => {
    if (!active) void workout(createWorkout(data,plan,scheduled))
    navigate('/workouts/active')
  }
}
