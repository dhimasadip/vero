import { useState } from 'react'
import { ArrowRight, Download, LogOut, Settings2, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProvider'
import { kgValue, weight } from '../../lib/format/numbers'
import type { BodyFocus, Profile } from '../../lib/api/types'
import { Heading, Modal, NumberField, Section } from '../../components/ui'
import { weekdays } from '../programs/schedule'
import { bodyFocusLabels } from '../workouts/suggestion'

type ProfileDraft = Omit<Profile, 'days' | 'minutes'> & {
  days: number | undefined
  minutes: number | undefined
}

const goals=['Build strength','Gain muscle','Lose fat','Body recomposition','General fitness']
const gear=['Barbell','Dumbbell','Cable','Machine','Bodyweight']
function ProfileEditor({onboarding=false}:{onboarding?:boolean}){
  const {data,profile,toast}=useApp()
  const [p,setP]=useState<ProfileDraft>(data.profile)
  const [stage,setStage]=useState(0)
  const navigate=useNavigate()
  const selectedWeekdays = p.trainingWeekdays ?? []
  const tooManyWeekdays = p.days !== undefined && selectedWeekdays.length > p.days
  function set<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setP(current => ({ ...current, [key]: value }))
  }
  function toggleWeekday(day: number) {
    const next = selectedWeekdays.includes(day)
      ? selectedWeekdays.filter(value => value !== day)
      : [...selectedWeekdays, day].sort((a, b) => a - b)
    set('trainingWeekdays', next)
  }
  function save(){
    const { days, minutes } = p
    if (days === undefined || minutes === undefined || tooManyWeekdays || (onboarding && !p.bodyFocus)) return
    if(!p.name.trim()){toast('Enter a name first.');return}
    try{new Intl.DateTimeFormat('en',{timeZone:p.timezone})}catch{toast('Enter a valid time zone, such as Asia/Jakarta.');return}
    void profile({...p,days,minutes,bodyFocus:p.bodyFocus??'full-body',onboarded:true});toast('Profile changes queued');if(onboarding)navigate('/dashboard')
  }
  return <form className="form-stack" onSubmit={e=>{e.preventDefault();if(onboarding&&stage<2)setStage(stage+1);else save()}}>
    {(!onboarding||stage===0)&&<div className="panel content-card form-stack">
      <h2><UserRound size={20}/> {onboarding?'Your profile':'Profile'}</h2>
      <label>Display name<input autoComplete="name" maxLength={60} required value={p.name} onChange={e=>set('name',e.target.value)}/></label>
      <div className="two-cols"><label>Training goal<select value={p.goal} onChange={e=>set('goal',e.target.value)}>{goals.map(g=><option key={g}>{g}</option>)}</select></label>
      <label>Experience<select value={p.experience} onChange={e=>set('experience',e.target.value)}>{['Beginner','Intermediate','Advanced'].map(v=><option key={v}>{v}</option>)}</select></label></div>
      <div className="three-cols form-grid"><NumberField label="Age" min={18} max={120} step={1} value={p.age||undefined} onChange={v=>set('age',v??0)}/>
      <NumberField label={'Weight ('+p.unit+')'} min={0.1} value={p.weight?weight(p.weight,p.unit):undefined} max={p.unit==='kg'?650:1433} onChange={v=>set('weight',kgValue(v??0,p.unit))}/>
      <NumberField label="Height (cm)" min={1} max={275} value={p.height||undefined} onChange={v=>set('height',v??0)}/></div>
      {p.weight>0&&p.height>0&&<p className="muted">BMI estimate · {(p.weight/(p.height/100)**2).toFixed(1)}</p>}
    </div>}
    {(!onboarding||stage===1)&&<div className="panel content-card form-stack">
      <h2><Settings2 size={18}/> Training preferences</h2>
      <div className="two-cols">
        <NumberField label="Training days / week" value={p.days} min={1} max={7} step={1} required onChange={v=>set('days',v)}/>
        <NumberField label="Preferred session (min)" value={p.minutes} min={10} max={180} step={1} required onChange={v=>set('minutes',v)}/>
      </div>
      <div className="two-cols"><label>Weight units<select value={p.unit} onChange={e=>set('unit',e.target.value as Profile['unit'])}><option value="kg">Kilograms</option><option value="lb">Pounds</option></select></label>
      <label>Appearance<select value={p.theme} onChange={e=>set('theme',e.target.value as Profile['theme'])}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></label></div>
      <label>Time zone<input list="timezones" required value={p.timezone} onChange={e=>set('timezone',e.target.value)}/><datalist id="timezones">{(Intl.supportedValuesOf?.('timeZone')??[p.timezone]).map(v=><option value={v} key={v}/>)}</datalist></label>
      <div><strong>Available equipment</strong><div className="quick-actions wrap">{gear.map(v=><button key={v} type="button" className="button secondary" aria-pressed={p.equipment.includes(v)} onClick={()=>set('equipment',p.equipment.includes(v)?p.equipment.filter(e=>e!==v):[...p.equipment,v])}>{v}</button>)}</div></div>
      <label>Limitations or exercises to avoid<textarea maxLength={600} value={p.limitations} onChange={e=>set('limitations',e.target.value)}/></label>
    </div>}
    {(!onboarding || stage === 2) && <div className="panel content-card form-stack">
      <h2><Settings2 size={18}/> Workout recommendations</h2>
      <label>What part of your body do you want to focus on?
        <select required value={p.bodyFocus ?? (onboarding ? '' : 'full-body')} onChange={e => set('bodyFocus', e.target.value as BodyFocus)}>
          {onboarding && <option value="" disabled>Choose a training focus</option>}
          {Object.entries(bodyFocusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <div role="group" aria-label="Preferred training days">
        <strong>Which days do you prefer to train?</strong>
        <p className="muted">Optional. Pick up to {p.days ?? 0} days and Vero will space out the rest.</p>
        <div className="quick-actions">
          {weekdays.map((label, i) => {
            const day = i + 1
            const selected = selectedWeekdays.includes(day)
            return <button key={day} type="button" className="button secondary" aria-label={label} aria-pressed={selected}
              disabled={!selected && selectedWeekdays.length >= (p.days ?? 0)} onClick={() => toggleWeekday(day)}>{label.slice(0, 3)}</button>
          })}
        </div>
      </div>
      {tooManyWeekdays && <p role="alert" className="danger-text">Choose no more than {p.days} preferred training days.</p>}
    </div>}
    {!onboarding&&<div className="panel content-card form-stack"><h2>Coach privacy</h2><label className="inline-label"><input type="checkbox" checked={p.aiConsent} onChange={e=>set('aiConsent',e.target.checked)}/> Allow AI processing for Vero Coach</label><p className="muted">When you send a message, the configured provider receives your message and up to eight recent workout summaries. When you ask it for a program, it also uses your training goal, experience, equipment, schedule and limitations. You can turn this off at any time.</p></div>}
    <div className="quick-actions">{onboarding&&stage>0&&<button type="button" className="button secondary" onClick={()=>setStage(stage-1)}>Back</button>}
      <button className="button primary" disabled={(!onboarding || stage === 2) && tooManyWeekdays}>{onboarding?stage<2?'Continue':'Finish setup':'Save preferences'} <ArrowRight size={17}/></button></div>
  </form>
}
export function Onboarding(){
  return <div className="page stack"><Heading title="Make Vero yours" detail="Set your goals and preferences to make planning easier."/><ProfileEditor onboarding/></div>
}
export function Settings(){
  const {data,auth,toast,status,retry,resetPending}=useApp()
  const [deleting,setDeleting]=useState(false)
  const [reset,setReset]=useState(false)
  const [pw,setPw]=useState('')
  const [error,setError]=useState('')
  const [working,setWorking]=useState(false)
  const navigate=useNavigate()
  async function action(type:string){
    setWorking(true);setError('')
    try{await auth(type,{password:pw});navigate('/login',{replace:true})}catch(err){setError((err as Error).message);toast((err as Error).message)}
    finally{setWorking(false)}
  }
  return <div className="page stack"><Heading title="Settings" detail={data.email} back="/dashboard"/>
    {data.admin&&<Link to="/admin" className="button secondary align-start">Open admin console <ArrowRight size={17}/></Link>}
    <ProfileEditor key={data.id}/>
    <Section title="Your data">
      <div className="panel content-card form-stack">
        <div className="list-line"><strong>Sync status</strong><span>{status}</span></div>
        {status!=='All changes saved'&&<div className="quick-actions wrap"><button className="button secondary" onClick={retry}>Retry sync</button><button className="button quiet danger-text" onClick={()=>setReset(true)}>Discard pending changes</button></div>}
        <a className="button secondary align-start" href="/api/v1/me/export" download><Download size={17}/> Export data (JSON)</a>
        <button className="button secondary align-start" onClick={()=>void action('logout')} disabled={working}><LogOut size={17}/> Sign out</button>
        <button className="button quiet danger-text align-start" onClick={()=>setDeleting(true)}>Delete account</button>
      </div>
    </Section>
    {deleting&&<Modal title="Delete your account?" close={()=>setDeleting(false)}><form className="form-stack" onSubmit={e=>{e.preventDefault();void action('delete')}}>
      <p>Your training log and account will be permanently deleted.</p><label>Confirm password<input type="password" autoComplete="current-password" required value={pw} onChange={e=>setPw(e.target.value)}/></label>
      {error&&<p role="alert" className="danger-text">{error}</p>}<button className="button danger wide" disabled={working}>Delete account</button></form></Modal>}
    {reset&&<Modal title="Discard unsynced changes?" close={()=>setReset(false)}><p>Vero will reload the server’s current data and remove the pending changes on this device.</p><button className="button danger wide" onClick={()=>void resetPending().then(()=>setReset(false),err=>toast(err.message))}>Reload server version</button></Modal>}
  </div>
}
