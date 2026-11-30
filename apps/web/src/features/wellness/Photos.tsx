import { useEffect, useState } from 'react'
import { Camera, Download, Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api/client'
import { useApp } from '../../app/AppProvider'
import { dateLabel, localDay } from '../../lib/format/dates'
import { Empty, Modal, Section } from '../../components/ui'

type Photo = { id: string; day: string; angle: string }
const src = (id: string) => '/api/v1/progress-photos/' + id
const read = (file: File) => new Promise<string>((resolve,reject)=>{
  const r=new FileReader()
  r.onload=()=>resolve(String(r.result).split(',')[1]??'')
  r.onerror=()=>reject(new Error('The photo could not be read.'))
  r.readAsDataURL(file)
})
export function Photos(){
  const {data}=useApp()
  const [photos,setPhotos]=useState<Photo[]|null>(null)
  const [selected,setSelected]=useState<string[]>([])
  const [add,setAdd]=useState(false)
  const [del,setDel]=useState<Photo>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [file,setFile]=useState<File>()
  const today=localDay(data.profile.timezone)
  const [day,setDay]=useState(today)
  const [angle,setAngle]=useState('Front')
  async function refresh(){
    try{setPhotos(await api<Photo[]>('/progress-photos'));setError('')}catch(err){setError((err as Error).message)}
  }
  useEffect(()=>{void refresh()},[])
  function select(id:string){setSelected(selected.includes(id)?selected.filter(v=>v!==id):[...selected.slice(-1),id])}
  async function upload(){
    if(!file)return
    if(file.size>4*1024*1024||!['image/jpeg','image/png'].includes(file.type)){setError('Choose a JPEG or PNG file up to 4 MB.');return}
    setBusy(true);setError('')
    try {
      const image=await api<Photo>('/progress-photos',{day,angle,data:await read(file)})
      setPhotos([image,...photos??[]]);setAdd(false);setFile(undefined)
    }catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }
  async function remove(){
    if(!del)return
    setBusy(true);setError('')
    try{await api(src(del.id).slice('/api/v1'.length),{},'DELETE');setPhotos((photos??[]).filter(p=>p.id!==del.id));setSelected(selected.filter(k=>k!==del.id));setDel(undefined)}
    catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }
  const comparison=selected.map(id=>photos?.find(p=>p.id===id)).filter((p):p is Photo=>Boolean(p))
  return <Section title="Progress photos" action={<button className="button secondary" onClick={()=>{setError('');setAdd(true)}}><Plus size={17}/> Add photo</button>}>
    <div className="panel content-card form-stack">
      {photos?.length===0&&<Empty title="No progress photos" detail="Add a private photo to compare your progress over time."/>}
      {!photos&&!error&&<p className="muted" role="status">Loading photos…</p>}
      {error&&!add&&!del&&<div className="quick-actions"><p className="warning-text" role="alert">{error}</p><button className="button secondary" onClick={()=>void refresh()}>Retry</button></div>}
      {Boolean(photos?.length)&&<><p className="muted">Select two photos to compare them. Your photos are available only in this account.</p>
        {comparison.length===2&&<div className="two-cols photo-compare">{comparison.map(v=><figure key={v.id}><img src={src(v.id)} alt={v.angle+' progress photo'} /><figcaption>{v.angle} · {dateLabel(v.day)}</figcaption></figure>)}</div>}
        <div className="photo-grid">{photos!.map(v=><article key={v.id}>
          <button type="button" aria-pressed={selected.includes(v.id)} onClick={()=>select(v.id)} aria-label={'Compare '+v.angle+' photo from '+dateLabel(v.day)}>
            <img loading="lazy" decoding="async" src={src(v.id)} alt={v.angle+' progress photo'}/><span>{v.angle} · {dateLabel(v.day)}</span>
          </button>
          <div className="quick-actions"><a className="icon-button" download href={src(v.id)+'?download=1'} aria-label="Download photo"><Download size={17}/></a><button className="icon-button danger-text" onClick={()=>{setError('');setDel(v)}} aria-label="Delete photo"><Trash2 size={17}/></button></div>
        </article>)}</div></>}
    </div>
    {add&&<Modal title="Add progress photo" close={()=>{if(!busy){setAdd(false);setFile(undefined)}}}><form className="form-stack" onSubmit={e=>{e.preventDefault();void upload()}}>
      <div className="two-cols"><label>Date<input type="date" required max={today} value={day} onChange={e=>setDay(e.target.value)}/></label>
      <label>Angle<select value={angle} onChange={e=>setAngle(e.target.value)}>{['Front','Side','Back'].map(k=><option key={k}>{k}</option>)}</select></label></div>
      <label>JPEG or PNG (up to 4 MB)<input type="file" accept="image/jpeg,image/png" required onChange={e=>setFile(e.target.files?.[0])}/></label>
      {error&&<p role="alert" className="warning-text">{error}</p>}<button className="button primary" disabled={busy}><Camera size={17}/> {busy?'Saving…':'Save private photo'}</button>
    </form></Modal>}
    {del&&<Modal title="Delete this photo?" close={()=>{if(!busy)setDel(undefined)}}><p>The photo will be removed from your progress history.</p>{error&&<p role="alert" className="warning-text">{error}</p>}
      <button className="button danger wide" disabled={busy} onClick={()=>void remove()}>Delete photo</button></Modal>}
  </Section>
}
