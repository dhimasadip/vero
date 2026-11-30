import { describe, expect, it } from 'vitest'
import { localDay } from '../format/dates'
import { readiness } from '../../features/wellness/readiness'
import { summarize } from './metrics'
import type { Exercise, Movement } from '../api/types'

const bench: Exercise={id:'bench',name:'Bench press',equipment:'Barbell',pattern:'Push',load:'total',primary:['chest'],secondary:['triceps'],aliases:'',cue:''}
describe('training calculations',()=>{
  it('counts working sets only and keeps primary separate from secondary',()=>{
    const exercise={...bench,primary:['chest','chest'],secondary:['chest','triceps']}
    const m:Movement={id:'m',exercise,target:4,low:8,high:10,kg:55,rest:90,sets:[
      {id:'s1',kg:55,reps:8,seconds:0,type:'working',done:true},
      {id:'s2',kg:22,reps:8,seconds:0,type:'warm-up',done:true},
      {id:'s3',kg:55,reps:8,seconds:0,type:'working',done:false},
    ]}
    const result=summarize([m])
    expect(result.muscles.chest).toMatchObject({direct:1,secondary:0})
    expect(result.muscles.triceps.secondary).toBe(1)
    expect(result).toMatchObject({sets:1,volume:440,warmupVolume:176})
    expect(summarize([m],true).muscles.chest.direct).toBe(4)
  })
  it('keeps absent sleep and pain from generating an automatic score',()=>{
    expect(readiness().score).toBeNull()
    expect(readiness({sleep:7.5}).score).toBe(94)
    expect(readiness({sleep:8,pain:true}).score).toBeNull()
  })
  it('honors the training timezone',()=>{
    const date=new Date('2026-11-28T17:00:00Z')
    expect(localDay('Asia/Jakarta',date)).toBe('2026-11-29')
    expect(localDay('America/New_York',date)).toBe('2026-11-28')
  })
})
