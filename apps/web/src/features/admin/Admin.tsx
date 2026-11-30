import { useEffect, useState } from 'react'
import { Plus, Search, ShieldCheck } from 'lucide-react'
import { api } from '../../lib/api/client'
import { useApp } from '../../app/AppProvider'
import { id } from '../../lib/id'
import { muscleNames } from '../../components/muscles'
import type { Exercise } from '../../lib/api/types'
import { Empty, Heading, Modal, Section } from '../../components/ui'

interface AdminData {
  users:{id:string;email:string;disabled:boolean;admin:boolean}[]
  audit:{time:string;actor:string;action:string;target:string}[]
  catalog:Exercise[]
  aiConfigured:boolean
}
export default function Admin(){
  const {data}=useApp()
  if(!data.admin)return <div className="page stack"><Heading title="Admin" back="/dashboard"/><Empty title="Administrator access required" detail="Sign in with an authorized administrator account."/></div>
  return <AdminConsole/>
}
function AdminConsole(){
  const [view,setView]=useState<AdminData>()
  const [tab,setTab]=useState('catalog')
  const [error,setError]=useState('')
  const [query,setQuery]=useState('')
  const [editing,setEditing]=useState<Exercise>()
  const [busy,setBusy]=useState(false)
  async function load(){try{setView(await api('/admin'));setError('')}catch(err){setError((err as Error).message)}}
  async function save(path:string,value:object){
    setBusy(true);setError('')
    try{await api(path,value,'PUT');setEditing(undefined);await load()}catch(err){setError((err as Error).message)}finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[])
  const tokens=(v:string)=>v.split(',').map(p=>p.trim()).filter(Boolean)
  return <div className="page stack"><Heading title="Vero administration" detail="Manage the shared exercise catalog and account access." back="/settings" action={<div className="tile-icon"><ShieldCheck size={20}/></div>}/>
    <div className="segment">{['catalog','accounts','audit'].map(v=><button key={v} aria-pressed={tab===v} onClick={()=>setTab(v)}>{v[0].toUpperCase()+v.slice(1)}</button>)}</div>
    {error&&!editing&&<p role="alert" className="warning-text">{error}</p>}
    {!view&&<p role="status">{error?'Unable to load console':'Loading admin console…'}</p>}
    {view&&tab==='catalog'&&<Section title="Exercise catalog" action={<button className="button primary" onClick={()=>setEditing({id:id(),name:'',equipment:'Barbell',pattern:'',load:'total',primary:[],secondary:[],aliases:'',cue:''})}><Plus size={17}/> Add exercise</button>}>
      <div className="panel content-card"><div className="search-box"><Search size={17}/><input aria-label="Search admin catalog" value={query} onChange={e=>setQuery(e.target.value)}/></div>
        {view.catalog.filter(e=>e.name.toLowerCase().includes(query.toLowerCase())).map(e=><button key={e.id} className="list-line" onClick={()=>setEditing(e)}><strong>{e.name}</strong><small>{e.archived?'Archived':e.equipment}</small></button>)}</div></Section>}
    {view&&tab==='accounts'&&<Section title="Accounts"><div className="panel content-card">{view.users.map(u=><div className="list-line" key={u.id}><span>{u.email}</span>{u.admin?<small>Admin</small>:<button className="button secondary" disabled={busy} onClick={()=>void save('/admin/users/'+u.id,{disabled:!u.disabled})}>{u.disabled?'Enable':'Disable'}</button>}</div>)}</div></Section>}
    {view&&tab==='audit'&&<Section title="Recent changes"><div className="panel content-card"><p className="muted">AI provider {view.aiConfigured?'configured':'unavailable'}</p>
      {view.audit.map((v,i)=><div key={i} className="list-line"><strong>{v.action}</strong><small>{v.target} · {new Date(v.time).toLocaleString()}</small></div>)}{!view.audit.length&&<p>No admin changes recorded.</p>}</div></Section>}
    {editing&&<Modal title="Edit catalog exercise" close={()=>{if(!busy)setEditing(undefined)}}><form className="form-stack" onSubmit={e=>{e.preventDefault();void save('/admin/catalog/'+editing.id,editing)}}>
      <label>Name<input required maxLength={80} value={editing.name} onChange={e=>setEditing({...editing,name:e.target.value})}/></label>
      <div className="two-cols"><label>Equipment<input required value={editing.equipment} onChange={e=>setEditing({...editing,equipment:e.target.value})}/></label><label>Pattern<input value={editing.pattern} onChange={e=>setEditing({...editing,pattern:e.target.value})}/></label></div>
      <label>Load type<select value={editing.load} onChange={e=>setEditing({...editing,load:e.target.value as Exercise['load']})}>{['total','per-hand','added','assisted','bodyweight','time'].map(v=><option key={v}>{v}</option>)}</select></label>
      <MuscleInput title="Primary muscle IDs" value={editing.primary.join(', ')} change={v=>setEditing({...editing,primary:tokens(v)})}/>
      <MuscleInput title="Secondary muscle IDs" value={editing.secondary.join(', ')} change={v=>setEditing({...editing,secondary:tokens(v)})}/>
      <details><summary>Muscle ID reference</summary><p className="muted">{Object.keys(muscleNames).join(', ')}</p></details>
      <label>Technique cues<textarea value={editing.cue} onChange={e=>setEditing({...editing,cue:e.target.value})}/></label>
      <label className="inline-label"><input type="checkbox" checked={editing.archived??false} onChange={e=>setEditing({...editing,archived:e.target.checked})}/> Archive exercise</label>
      {error&&<p role="alert" className="warning-text">{error}</p>}<button className="button primary" disabled={busy}>Save catalog exercise</button>
    </form></Modal>}
  </div>
}
function MuscleInput({title,value,change}:{title:string;value:string;change:(s:string)=>void}){
  const [text,setText]=useState(value)
  return <label>{title}<input value={text} onChange={e=>{setText(e.target.value);change(e.target.value)}} placeholder="e.g. chest, triceps"/></label>
}
