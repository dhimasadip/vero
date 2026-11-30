import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider, useSession } from './AppProvider'
import { Dashboard } from '../features/dashboard/Dashboard'
import { display, Shell } from './Shell'

const Workouts = lazy(() => import('../features/workouts/WorkoutHistory').then(module => ({ default: module.Workouts })))
// Load the summary with the active workout so finishing works after losing connectivity.
const ActiveWorkout = lazy(() => import('../features/workouts/ActiveWorkout').then(module => ({ default: module.ActiveWorkout })))
const WorkoutDetail = lazy(() => import('../features/workouts/ActiveWorkout').then(module => ({ default: module.WorkoutDetail })))
const Programs = lazy(() => import('../features/programs/Programs').then(module => ({ default: module.Programs })))
const ProgramDetail = lazy(() => import('../features/programs/Programs').then(module => ({ default: module.ProgramDetail })))
const Calendar = lazy(() => import('../features/programs/Calendar').then(module => ({ default: module.Calendar })))
const Progress = lazy(() => import('../features/progress/Progress').then(module => ({ default: module.Progress })))
const Library = lazy(() => import('../features/exercises/Library').then(module => ({ default: module.Library })))
const ExerciseDetail = lazy(() => import('../features/exercises/Library').then(module => ({ default: module.ExerciseDetail })))
const CheckIn = lazy(() => import('../features/wellness/Wellness').then(module => ({ default: module.CheckIn })))
const Recovery = lazy(() => import('../features/wellness/Wellness').then(module => ({ default: module.Recovery })))
const Measurements = lazy(() => import('../features/wellness/Wellness').then(module => ({ default: module.Measurements })))
const Cardio = lazy(() => import('../features/wellness/Wellness').then(module => ({ default: module.Cardio })))
const SettingsPage = lazy(() => import('../features/account/Settings').then(module => ({ default: module.Settings })))
const Onboarding = lazy(() => import('../features/account/Settings').then(module => ({ default: module.Onboarding })))
const LogIn = lazy(() => import('../features/account/SignIn').then(module => ({ default: module.Auth })))
const Register = lazy(() => import('../features/account/SignIn').then(module => ({ default: () => <module.Auth register /> })))
const Admin = lazy(() => import('../features/admin/Admin'))
const PasswordRecovery = lazy(() => import('../features/account/PasswordRecovery'))
const Coach = lazy(() => import('../features/coach/Coach').then(module => ({ default: module.Coach })))
const Friends = lazy(() => import('../features/social/Friends').then(module => ({ default: module.Friends })))

function RequireAccount() {
  const { data } = useSession()
  const { pathname, search, hash } = useLocation()
  return data
    ? <Outlet />
    : <Navigate replace to="/login" state={{ returnTo: pathname + search + hash }} />
}

function AccountEntry() {
  const { data } = useSession()
  const { state } = useLocation()
  const requested = state?.returnTo
  const destination = typeof requested === 'string' && requested.startsWith('/') && !requested.startsWith('//')
    ? requested
    : '/dashboard'
  return data ? <Navigate replace to={data.profile.onboarded ? destination : '/onboarding'} /> : <Outlet />
}

function AccountLayout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = (display[pathname.slice(1)] ?? 'Account') + ' · Vero'
  }, [pathname])

  return (
    <main className="account-shell">
      <Suspense fallback={<div className="page load-skeleton" role="status" aria-label="Loading account screen"><i /><i /></div>}>
        <Outlet />
      </Suspense>
    </main>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<AccountLayout />}>
            <Route element={<AccountEntry />}>
              <Route path="login" element={<LogIn />} />
              <Route path="register" element={<Register />} />
            </Route>
            <Route path="forgot-password" element={<PasswordRecovery />} />
          </Route>
          <Route element={<RequireAccount />}>
            <Route element={<Shell />}>
              <Route index element={<Navigate replace to="/dashboard" />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="workouts" element={<Workouts />} />
              <Route path="workouts/active" element={<ActiveWorkout />} />
              <Route path="workouts/:id" element={<WorkoutDetail />} />
              <Route path="programs" element={<Programs />} />
              <Route path="programs/:id" element={<ProgramDetail />} />
              <Route path="calendar" element={<Calendar />} />
              <Route path="progress" element={<Progress />} />
              <Route path="friends" element={<Friends />} />
              <Route path="exercises" element={<Library />} />
              <Route path="exercises/:id" element={<ExerciseDetail />} />
              <Route path="check-in" element={<CheckIn />} />
              <Route path="recovery" element={<Recovery />} />
              <Route path="measurements" element={<Measurements />} />
              <Route path="cardio" element={<Cardio />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="onboarding" element={<Onboarding />} />
              <Route path="coach" element={<Coach />} />
              <Route path="admin" element={<Admin />} />
              <Route path="*" element={<Navigate replace to="/dashboard" />} />
            </Route>
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  )
}
