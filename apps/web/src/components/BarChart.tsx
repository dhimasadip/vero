import { useState } from 'react'
import { num } from '../lib/format/numbers'

type Point={label:string; value:number}
export function BarChart({points,unit}:{points:Point[];unit:string}){
  const [selected,setSelected]=useState(-1)
  const max=Math.max(1,...points.map(p=>p.value))
  return <div className="chart" aria-label={'Chart in '+unit}>
    <div className="chart-grid"><span>{num(max,1)}</span><span>{num(max/2,1)}</span><span>0</span></div>
    <div className="chart-bars">{points.map((p,i)=><div key={i} className="chart-column"><button type="button" className={selected===i?'selected':''} aria-label={p.label+': '+num(p.value,1)+' '+unit} aria-pressed={selected===i} onClick={()=>setSelected(selected===i?-1:i)}><i style={{height:(p.value?Math.max(3,p.value/max*100):1)+'%'}}/></button><span>{p.label}</span></div>)}</div>
    <p className="chart-summary" aria-live="polite">{points[selected]?points[selected].label+' · '+num(points[selected].value,1)+' '+unit:'Tap a bar to view its value.'}</p>
  </div>
}
