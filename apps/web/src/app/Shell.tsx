import { Suspense, useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, ChevronRight, Dumbbell, House, Play, Settings, Sparkles, UsersRound } from 'lucide-react'
import { useApp } from './AppProvider'

const tabs=[
  {icon:House,name:'Home',to:'/dashboard'},
  {icon:Dumbbell,name:'Workouts',to:'/workouts'},
  {icon:CalendarDays,name:'Program',to:'/programs'},
  {icon:ChartNoAxesColumnIncreasing,name:'Progress',to:'/progress'},
  {icon:Sparkles,name:'Coach',to:'/coach'},
  {icon:UsersRound,name:'Friends',to:'/friends'},
]
export const display:Record<string,string>={dashboard:'Overview',workouts:'Workouts',programs:'Program',progress:'Progress',coach:'Coach',friends:'Friends',calendar:'Calendar',exercises:'Exercise library','check-in':'Check-in',recovery:'Recovery',measurements:'Measurements',settings:'Settings',cardio:'Cardio',onboarding:'Setup',login:'Sign in',register:'Registration','forgot-password':'Password recovery',admin:'Admin'}

function Brand(){
  return <Link className="brand" to="/dashboard" aria-label="Vero home"><img src="/brand.svg" alt="" width="34" height="34"/><strong>vero<span>.</span></strong></Link>
}

export function Shell(){
  const {data,status,message,retry}=useApp()
  const {pathname}=useLocation()
  const active=data.workouts.find(w=>w.status!=='complete')
  const focused=pathname==='/workouts/active'
  const segment=pathname.split('/')[1]
  const section=display[segment]??'Training'
  const initial=data.profile.name?.trim().slice(0,1).toUpperCase()||'V'
  useEffect(()=>{window.scrollTo(0,0);document.title=(focused?'Active Workout':section)+' · Vero'},[pathname,focused,section])
  const syncIssue=status!=='All changes saved'&&status!=='Saving…'
  return <div className={'shell '+(focused?'focused':'')}>
    <a href="#main" className="skip-link">Skip to content</a>
    <aside className="sidebar">
      <div className="brand-wrap"><Brand/><span>TRAINING LOG</span></div>
      <nav className="side-nav" aria-label="Main navigation">{tabs.map(({icon:Icon,name,to})=><NavLink key={to} to={to}><Icon size={19} strokeWidth={1.8}/><span>{name}</span></NavLink>)}</nav>
      <div className="sidebar-bottom">
        <Link className="settings-nav" to="/settings"><Settings size={19}/> Settings</Link>
      </div>
    </aside>
    <div className="shell-body">
      <header className="topbar"><div className="mobile-brand"><Brand/></div><div className="crumb"><span>Training</span><ChevronRight size={14}/><strong>{section}</strong></div>
        <div className="top-actions">
          {syncIssue&&<button type="button" className="sync-button" onClick={retry} aria-label={'Retry sync, '+status}>{status}</button>}
          <Link className="header-calendar icon-button" to="/calendar" aria-label="Training calendar"><CalendarDays size={19}/></Link>
          <Link className="avatar" to="/settings" aria-label={'Profile and settings for '+data.profile.name}>{initial}</Link>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<div className="page load-skeleton" role="status" aria-label="Loading screen"><i/><i/><i/></div>}><Outlet/></Suspense>
      </main>
    </div>
    {active&&!focused&&<Link className="resume-bar" to="/workouts/active"><Play size={15} fill="currentColor"/><span>{active.name}</span><strong>Resume</strong><ArrowRight size={18}/></Link>}
    <nav className="bottom-nav" aria-label="Mobile navigation">{tabs.map(({icon:Icon,name,to})=><NavLink key={to} to={to}><Icon size={20} strokeWidth={1.8}/><span>{name}</span></NavLink>)}</nav>
    {message&&<div className="toast" role="status">{message}</div>}
  </div>
}
