import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronLeft, ChevronRight, Clock3, Ellipsis, ListPlus, Pause, Play, Plus, ScanLine, Timer, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Anatomy } from '../../components/Anatomy'

import { drafts } from '../../lib/offline/drafts'
import { useApp } from '../../app/AppProvider'
import { clockText, kgValue, weight } from '../../lib/format/numbers'
import { id } from '../../lib/id'
import { previousSets } from './history'
import { seedMove } from './drafts'
import { summarize } from '../../lib/fitness/metrics'
import type { Exercise, Movement, SetLog, Workout } from '../../lib/api/types'
import { Empty, Modal } from '../../components/ui'

import { ExercisePicker } from '../exercises/ExercisePicker'

const makeSet = (m: Movement, prior?: SetLog): SetLog => ({id:id(),kg:prior?.kg??m.kg,reps:prior?.reps??m.low,seconds:m.exercise.load==='time'?prior?.seconds||30:0,type:'working',done:false})
const loadLabels: Record<Exercise['load'],string> = {total:'Total load','per-hand':'Per dumbbell',added:'Added load',assisted:'Assistance',bodyweight:'Bodyweight',time:'Timed set'}

export function WorkoutEditor({item, historical=false, closeEditor}:{item:Workout;historical?:boolean;closeEditor?:()=>void}) {
  const {data,workout,deleteWorkout,status,toast}=useApp()
  const navigate=useNavigate()
  const [index,setIndex]=useState(()=>Math.max(0,item.movements.findIndex(m=>m.sets.some(s=>!s.done))))
  const [now,setNow]=useState(Date.now)
  const [sheet,setSheet]=useState<'picker'|'replace'|'map'|'menu'|'finish'|'discard'|'set'|null>(null)
  const [selectedSet,setSelectedSet]=useState('')
  const [planned,setPlanned]=useState(false)
  const [mute,setMute]=useState(true)
  const [fields,setFields]=useState<Record<string,{kg?:string;reps?:string;seconds?:string}>>({})
  const [notes,setNotes]=useState(item.notes??'')
  const fieldKey='workout-inputs:'+data.id+':'+item.id
  useEffect(()=>{let alive=true;void drafts.read<typeof fields>(fieldKey).then(v=>{if(v&&alive)setFields(old=>({...v,...old}))});return()=>{alive=false}},[fieldKey])
  useEffect(()=>{const tick=()=>setNow(Date.now());const timer=setInterval(tick,500);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[])
  const moves=item.movements
  const current=moves[Math.min(index,Math.max(0,moves.length-1))]
  const history=useMemo(()=>previousSets(data,item),[data.workouts,item.id,item.started])
  const before=current?history.get(current.exercise.id)?.sets.filter(s=>s.done && s.type!=='warm-up')??[]:[]
  const unit=data.profile.unit
  const actual=useMemo(()=>summarize(moves),[moves])
  const remaining=Math.max(0,(item.restEnd??0)-now)
  const elapsed=(item.ended||item.paused||now)-item.started-(item.pausedTotal??0)
  const next=moves[index+1]
  const allSets=moves.flatMap(m=>m.sets)
  const done=allSets.filter(s=>s.done).length
  const set=current?.sets.find(s=>s.id===selectedSet)
  const blocked=item.status==='paused'&&!historical
  function patch(next:Partial<Workout>){void workout({...item,...next})}
  function changeMove(m:Movement){patch({movements:moves.map(v=>v.id===m.id?m:v)})}
  function inputValue(s:SetLog,key:'kg'|'reps'|'seconds'){
    const value=fields[s.id]?.[key]
    return value??String(key==='kg'?weight(s.kg,unit):s[key])
  }
  function inputChange(id:string,key:'kg'|'reps'|'seconds',value:string){
    const next={...fields,[id]:{...fields[id],[key]:value}}
    setFields(next);void drafts.put(fieldKey,next).catch(()=>{})
  }
  function clearFields(id:string){
    const next={...fields};delete next[id];setFields(next);void drafts.put(fieldKey,next).catch(()=>{})
  }
  function saveSet(s:SetLog,complete=s.done,extra:Partial<SetLog>={}) {
    if(!current)return
    const values={...s,...extra,kg:kgValue(Number(inputValue(s,'kg')),unit),reps:Number(inputValue(s,'reps')),seconds:Number(inputValue(s,'seconds')),done:complete,doneAt:complete?s.doneAt??Date.now():undefined}
    if(!Number.isFinite(values.kg)||values.kg<0||values.kg>2000||!Number.isInteger(values.reps)||values.reps<0||values.reps>999||!Number.isInteger(values.seconds)||values.seconds<0||values.seconds>86400||complete&&(current.exercise.load==='time'?values.seconds<=0:values.reps<=0)){
      toast('Enter a valid load and positive reps or duration.');return
    }
    const rest=!historical && complete&&!s.done ? Date.now()+current.rest*1000 : item.restEnd
    patch({restEnd:rest,movements:moves.map(m=>m.id===current.id?{...m,sets:m.sets.map(v=>v.id===s.id?values:v)}:m)})
    clearFields(s.id)
  }
  function selectExercise(e:Exercise) {
    const move=seedMove(e)
    move.sets=Array.from({length:move.target},()=>makeSet(move))
    if(sheet==='replace'&&current){
      if(current.sets.some(s=>s.done)){toast('Add the alternative as a separate exercise to keep completed sets.');return}
      patch({movements:moves.map(m=>m.id===current.id?move:m)})
    }else{
      patch({movements:[...moves,move]});setIndex(moves.length)
    }
  }
  function shift(step:number){
    const at=index+step
    if(at<0||at>=moves.length)return
    const reordered=[...moves]
    ;[reordered[index],reordered[at]]=[reordered[at],reordered[index]]
    patch({movements:reordered});setIndex(at);setSheet(null)
  }
  function finish(){
    if(!done){toast('Complete at least one set before finishing.');return}
    const end=Date.now()
    patch({status:'complete',ended:end,pausedTotal:(item.pausedTotal??0)+(item.paused?end-item.paused:0),restEnd:0,notes})
    navigate('/workouts/'+item.id,{replace:true})
  }
  function pause(){
    if(blocked)patch({status:'active',paused:0,pausedTotal:(item.pausedTotal??0)+Date.now()-(item.paused??Date.now())})
    else patch({status:'paused',paused:Date.now()})
  }
  return <div className="page workout-page stack">
    <div className="active-header"><Link to={historical?'/workouts/'+item.id:'/dashboard'} className="icon-button bordered" aria-label="Back" onClick={historical?closeEditor:undefined}><ArrowLeft size={22}/></Link>
      <div><small>{historical?'EDIT WORKOUT':blocked?'PAUSED':'ACTIVE WORKOUT'}</small><h1>{item.name}</h1></div>
      {!historical&&<span className="session-clock"><Clock3 size={16}/>{clockText(elapsed)}</span>}
    </div>
    <div className="active-progress">
      <div className="section-head"><span>{moves.length?'Exercise '+(Math.min(index,moves.length-1)+1)+' of '+moves.length:'No exercises added'}</span><span>{done} / {allSets.length} sets</span></div>
      <progress max={Math.max(1,allSets.length)} value={done} aria-label="Completed sets"/>
    </div>
    {current ?
      <section className="panel content-card logging-card">
        <div className="section-head"><div><div className="overline">{current.exercise.equipment} · {loadLabels[current.exercise.load]}</div><h2>{current.exercise.name}</h2></div>
          <button className="icon-button bordered" onClick={()=>setSheet('menu')} aria-label="Exercise options"><Ellipsis size={23}/></button></div>
        <p className="target-line">Target <strong>{current.target} × {current.exercise.load==='time'?'time':current.low+'–'+current.high+' reps'}</strong>{current.kg>0&&<> · {weight(current.kg,unit)} {unit}</>}</p>
        <div className="table-wrap"><table className="set-table">
          <thead><tr><th>Set</th><th>Previous</th>{current.exercise.load!=='bodyweight'&&current.exercise.load!=='time'&&<th>{current.exercise.load==='assisted'?'Assist ':''}{unit}</th>}<th>{current.exercise.load==='time'?'Sec':'Reps'}</th><th><span className="visually-hidden">Complete</span></th></tr></thead>
          <tbody>{current.sets.map((s,i)=><tr key={s.id} className={s.done?'set-completed':''}>
            <td><button className="set-index" type="button" aria-label={'Set '+(i+1)+' options'} onClick={()=>{setSelectedSet(s.id);setSheet('set')}}>{s.type==='working'?i+1:s.type.slice(0,1).toUpperCase()}</button></td>
            <td className="previous">{before[i] ? current.exercise.load==='time'?before[i].seconds+'s':(before[i].kg?weight(before[i].kg,unit)+' × ':'')+before[i].reps : '—'}</td>
            {current.exercise.load!=='bodyweight'&&current.exercise.load!=='time'&&<td><input type="number" inputMode="decimal" min="0" step="any" aria-label={'Set '+(i+1)+' weight'} disabled={blocked} value={inputValue(s,'kg')} onChange={e=>inputChange(s.id,'kg',e.target.value)}/></td>}
            <td>{current.exercise.load==='time'?<input type="number" inputMode="numeric" min="0" aria-label={'Set '+(i+1)+' seconds'} disabled={blocked} value={inputValue(s,'seconds')} onChange={e=>inputChange(s.id,'seconds',e.target.value)}/>:<input type="number" inputMode="numeric" min="0" aria-label={'Set '+(i+1)+' reps'} disabled={blocked} value={inputValue(s,'reps')} onChange={e=>inputChange(s.id,'reps',e.target.value)}/>}</td>
            <td><button className={'set-check '+(s.done?'checked':'')} aria-pressed={s.done} aria-label={(s.done?'Undo set ':'Complete set ')+(i+1)} disabled={blocked} onClick={()=>saveSet(s,!s.done)}><Check size={20}/></button></td>
          </tr>)}</tbody>
        </table></div>
        <div className="quick-actions"><button className="button secondary" disabled={blocked} onClick={()=>changeMove({...current,sets:[...current.sets,makeSet(current,current.sets.at(-1))]})}><Plus size={17}/> Add set</button>
          <button className="button quiet" onClick={()=>setSheet('map')}><ScanLine size={17}/> Muscle map</button></div>
      </section> :
      <Empty title="Add your first exercise" detail="Pick a movement and start logging your sets." action={<button className="button primary" onClick={()=>setSheet('picker')}><Plus size={17}/> Add exercise</button>}/>}
    {current&&<div className="exercise-navigation panel"><button className="icon-button" aria-label="Previous exercise" disabled={!index} onClick={()=>setIndex(index-1)}><ChevronLeft size={22}/></button>
      <button className="exercise-next" disabled={!next} onClick={()=>setIndex(index+1)}><span>{next?'UP NEXT':'LAST EXERCISE'}</span><strong>{next?.exercise.name??'Finish when you’re ready'}</strong></button>
      <button className="icon-button" aria-label="Next exercise" disabled={!next} onClick={()=>setIndex(index+1)}><ChevronRight size={22}/></button></div>}
    {remaining>0&&!historical&&<div className="rest-panel panel" aria-label="Rest timer"><Timer size={19}/><div><small>REST TIMER</small><strong>{clockText(remaining+999)}</strong></div>
      <button className="button secondary" onClick={()=>patch({restEnd:Date.now()+remaining+15000})}>+15 s</button>
      <button className="button quiet" onClick={()=>patch({restEnd:Date.now()+(current?.rest??90)*1000})}>Restart</button><button className="icon-button" onClick={()=>patch({restEnd:0})} aria-label="Skip rest"><X size={20}/></button></div>}
    <div className="workout-footer">
      <span className="save-status"><i/>{status}</span>
      <div className="quick-actions">
        {current&&<button className="button secondary" onClick={()=>setSheet('picker')}><ListPlus size={17}/> Add exercise</button>}
        {!historical&&!current&&<button className="button quiet danger-text" onClick={()=>setSheet('discard')}>Discard workout</button>}
        {!historical&&<button className="icon-button bordered" aria-label={blocked?'Resume session':'Pause session'} onClick={pause}>{blocked?<Play size={18}/>:<Pause size={18}/>}</button>}
        {historical ? <button className="button primary" onClick={()=>{let invalid=false;const changed=moves.map(m=>({...m,sets:m.sets.map(s=>{const f=fields[s.id];if(!f)return s;const v={...s,kg:f.kg===undefined?s.kg:kgValue(Number(f.kg),unit),reps:f.reps===undefined?s.reps:Number(f.reps),seconds:f.seconds===undefined?s.seconds:Number(f.seconds)};if(v.kg<0||v.kg>2000||!Number.isInteger(v.reps)||v.reps<0||v.reps>999||!Number.isInteger(v.seconds)||v.seconds<0||v.seconds>86400||v.done&&(m.exercise.load==='time'?v.seconds===0:v.reps===0))invalid=true;return v})}));if(invalid){toast('Check the edited set values.');return}patch({movements:changed,notes});void drafts.put(fieldKey,{}).catch(()=>{});closeEditor?.()}}><Check size={16}/> Save changes</button> :
          <button className="button primary" onClick={()=>setSheet('finish')}><Check size={17}/> Finish workout</button>}
      </div>
    </div>
    {sheet==='picker'&&<ExercisePicker close={()=>setSheet(null)} select={selectExercise}/>}
    {sheet==='replace'&&current&&<ExercisePicker close={()=>setSheet(null)} select={selectExercise} original={current.exercise}/>}
    {sheet==='map'&&<Modal title="Muscle map" close={()=>setSheet(null)}><div className="segment"><button onClick={()=>setPlanned(false)} aria-pressed={!planned}>Actual</button><button onClick={()=>setPlanned(true)} aria-pressed={planned}>Planned</button></div>
      <Anatomy metric={planned?summarize(moves,true):actual} label={planned?'Planned working sets':'Completed working sets'}/></Modal>}
    {sheet==='menu'&&current&&<Modal title="Exercise options" close={()=>setSheet(null)}><div className="option-list">
      <button onClick={()=>setSheet('replace')} disabled={current.sets.some(v=>v.done)}>Replace exercise <ArrowRight size={17}/></button>
      <button onClick={()=>shift(-1)} disabled={index===0}>Move up <ArrowUp size={16}/></button><button onClick={()=>shift(1)} disabled={!next}>Move down <ArrowDown size={16}/></button>
      <label>Superset group<input placeholder="e.g. A" maxLength={12} defaultValue={current.group} onBlur={e=>{if(e.target.value!==current.group)changeMove({...current,group:e.target.value})}}/></label>
      <label>Rest after each set (seconds)<input type="number" min="0" max="1800" defaultValue={current.rest} onBlur={e=>{const v=e.target.valueAsNumber;if(Number.isInteger(v)&&v>=0&&v<=1800&&v!==current.rest)changeMove({...current,rest:v})}}/></label>
      <button disabled={current.sets.some(v=>v.done)} onClick={()=>{patch({movements:moves.filter(m=>m.id!==current.id)});setIndex(Math.max(0,index-1));setSheet(null)}}>Remove exercise <Trash2 size={16}/></button>
      {!historical&&<><button onClick={()=>{setMute(!mute);if(mute)toast('Timer alert enabled for this tab')}}>{mute?'Enable timer alert':'Mute timer alert'} {mute?<Volume2 size={17}/>:<VolumeX size={17}/>}</button>
      <button className="danger-text" onClick={()=>setSheet('discard')}>Discard workout <Trash2 size={17}/></button></>}
    </div></Modal>}
    {sheet==='set'&&set&&current&&<SetDetails key={set.id} set={set} close={()=>setSheet(null)} save={extra=>{saveSet(set,set.done,extra);setSheet(null)}} remove={()=>{changeMove({...current,sets:current.sets.filter(s=>s.id!==set.id)});clearFields(set.id);setSheet(null)}}/>}
    {sheet==='finish'&&<Modal title="Finish workout?" close={()=>setSheet(null)}>
      <p>{done} {done===1?'set':'sets'} logged. {allSets.length>done?'Unfinished sets are excluded from your results.':'Your session is ready to save.'}</p>
      <label>Workout notes <textarea maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Optional"/></label>
      <button className="button primary wide" disabled={!done} onClick={finish}><Check size={17}/> Finish and view summary</button>
    </Modal>}
    {sheet==='discard'&&<Modal title="Discard this workout?" close={()=>setSheet(null)}><p>The session and the sets you’ve logged will be removed.</p><button className="button danger wide" onClick={()=>{void deleteWorkout(item);navigate('/workouts')}}>Discard workout</button></Modal>}
    <RestAlert armed={!mute&&!historical} end={item.restEnd??0} now={now} toast={toast}/>
  </div>
}

function RestAlert({armed,end,now,toast}:{armed:boolean;end:number;now:number;toast:(value:string)=>void}){
  const [played,setPlayed]=useState(0)
  useEffect(()=>{if(armed&&end&&now>=end&&now-end<1600&&played!==end){setPlayed(end);toast('Rest is over. Ready for your next set.');try{navigator.vibrate?.(140)}catch{}}},[armed,end,now,played,toast])
  return null
}
function SetDetails({set,close,save,remove}:{set:SetLog;close:()=>void;save:(value:Partial<SetLog>)=>void;remove:()=>void}) {
  const [v,setV]=useState(set)
  return <Modal title="Set details" close={close}><form className="form-stack" onSubmit={e=>{e.preventDefault();save({type:v.type,rpe:v.rpe,rir:v.rir,notes:v.notes})}}>
    <label>Set type<select value={v.type} onChange={e=>setV({...v,type:e.target.value as SetLog['type']})}>{['working','warm-up','drop','failure'].map(k=><option key={k}>{k}</option>)}</select></label>
    <div className="two-cols"><label>RPE<input type="number" min="1" max="10" step="0.5" value={v.rpe??''} onChange={e=>setV({...v,rpe:e.target.value?e.target.valueAsNumber:undefined})}/></label>
      <label>Reps in reserve<input type="number" min="0" max="10" value={v.rir??''} onChange={e=>setV({...v,rir:e.target.value?e.target.valueAsNumber:undefined})}/></label></div>
    {v.rpe&&v.rir!==undefined&&Math.abs(v.rpe+v.rir-10)>1?<p className="warning-text">RPE and reps in reserve may be inconsistent.</p>:null}
    <label>Notes<textarea maxLength={400} value={v.notes??''} onChange={e=>setV({...v,notes:e.target.value})}/></label>
    <div className="form-actions"><button type="button" className="button quiet danger-text" onClick={remove}><Trash2 size={17}/> Remove set</button><button className="button primary">Save details</button></div>
  </form></Modal>
}
