import { useState } from 'react'
import { Dumbbell, Plus, Search } from 'lucide-react'
import { muscleNames } from '../../components/muscles'
import type { Exercise } from '../../lib/api/types'
import { Modal } from '../../components/ui'
import { useCatalog } from './catalog'

export function ExercisePicker({ select, close, original }: { select: (e: Exercise) => void; close: () => void; original?: Exercise }) {
  const catalog = useCatalog()
  const [query,setQuery] = useState('')
  const [similar,setSimilar] = useState(Boolean(original))
  const list = catalog.filter(e => (e.name+' '+e.aliases+' '+e.equipment).toLowerCase().includes(query.trim().toLowerCase()) &&
    (!similar || original && e.id!==original.id && (e.pattern===original.pattern || e.primary.some(m=>original.primary.includes(m)))))
  return <Modal title={original?'Replace exercise':'Add exercise'} close={close}>
    <div className="search-box"><Search size={18}/><input autoFocus aria-label="Search exercises" placeholder="Search exercises" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    {original && <label className="inline-label"><input type="checkbox" checked={similar} onChange={e=>setSimilar(e.target.checked)}/> Show similar movements</label>}
    <div className="picker-list">{list.map(e=><button key={e.id} type="button" className="workout-row" onClick={()=>{select(e);close()}}>
      <span className="row-icon"><Dumbbell size={17}/></span><span className="row-title"><strong>{e.name}</strong><small>{e.equipment} · {e.primary.map(m=>muscleNames[m]).join(', ')}</small></span><Plus size={17}/>
    </button>)}{!list.length&&<p className="muted">No matching exercises.</p>}</div>
  </Modal>
}
