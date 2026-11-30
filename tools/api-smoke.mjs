import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const origin = process.env.VERO_TEST_ORIGIN || 'http://localhost:8771'
const password = 'Local smoke check ' + randomUUID()
const key = () => randomUUID()
function athlete() {
  let cookie = ''
  return async (path, value, options={}) => {
    const { method, status=200, crossOrigin=false, raw=false } = options
    const res = await fetch(origin+'/api/v1'+path,{
      method:method??(value===undefined?'GET':'POST'),
      headers:{...(cookie?{Cookie:cookie}:{}),...(value===undefined?{}:{'Content-Type':'application/json'}),...(crossOrigin?{Origin:'https://example.test'}:{})},
      ...(value===undefined?{}:{body:JSON.stringify(value)}),
    })
    const session=res.headers.get('set-cookie')
    if(session)cookie=session.split(';')[0]
    if(res.status!==status)throw Error(path+' returned '+res.status+' expected '+status+' '+await res.text())
    return raw?res:res.json()
  }
}
const a=athlete(), b=athlete(), c=athlete()
const register=(client,name)=>client('/auth/register',{name, email:key()+'@example.test',password})
const mutate=(client,type,entity,base,value,id=key())=>client('/operations',{id,type,entity,base,value})
let aReady=false,bReady=false,cReady=false
try{
  const visitor=athlete()
  const denied=await visitor('/dashboard',undefined,{status:401,raw:true})
  assert.equal(denied.headers.get('set-cookie'),null)
  await visitor('/workouts',undefined,{status:401})
  await visitor('/social/feed',undefined,{status:401})
  const accountA='smoke-'+key()+'@example.test'
  const {id: authorID}=await a('/auth/register',{name:'Smoke A',email:accountA,password});aReady=true
  await register(b,'Smoke B');bReady=true
  await register(c,'Smoke C');cReady=true
  const first=await a('/dashboard')
  assert.equal(first.workouts.length,0)
  assert.equal(first.entries.length,0)
  const exercise=first.catalog.find(e=>e.id==='bench')
  const day=new Date().toISOString().slice(0,10)
  await mutate(a,'profile.put','profile',0,{...first.profile,weight:80})
  const w={id:key(),name:'Bench smoke test',day,status:'active',started:Date.now()-30*60000,revision:0,movements:[{
    id:key(),exercise,target:3,low:8,high:10,kg:55,rest:90,sets:[{id:key(),kg:55,reps:8,seconds:0,type:'working',done:false}],
  }]}
  const start=await mutate(a,'workout.put',w.id,0,w)
  assert.equal(start.value.revision,1)
  await a('/social/workouts/'+w.id,{revision:1},{method:'PUT',status:409})
  const write={id:key(),type:'workout.put',entity:w.id,base:1,value:{...w,restEnd:Date.now()+90000,movements:[{...w.movements[0],sets:[{...w.movements[0].sets[0],done:true}]}]}}
  const [one,two]=await Promise.all([a('/operations',write),a('/operations',write)])
  assert.deepEqual(one,two)
  assert.equal(one.value.metrics.sets,1)
  assert.equal((await a('/dashboard')).workouts[0].restEnd,write.value.restEnd)
  assert.equal((await a('/workouts/'+w.id+'/muscles')).actual.muscles.chest.direct,1)
  await b('/workouts/'+w.id,undefined,{status:404})
  await a('/operations',{...write,id:key()},{status:409})
  await a('/operations',{...write,id:key()},{crossOrigin:true,status:403})
  const finished=await mutate(a,'workout.put',w.id,2,{...one.value,status:'complete',ended:Date.now(),notes:'Private workout notes'})
  assert.equal(finished.value.metrics.volume,440)
  assert.equal(finished.value.metrics.calories,105)
  const sharePath='/social/workouts/'+w.id
  const initialShare=await a(sharePath)
  assert.equal(initialShare.handle,'')
  assert.equal(initialShare.post,null)
  await a(sharePath,{revision:initialShare.revision},{method:'PUT',status:409})
  const authorHandle='smoke_'+key().slice(0,8)
  const followerHandle='smoke_'+key().slice(0,8)
  assert.deepEqual(await a('/social/handle',{handle:'@'+authorHandle.toUpperCase()},{method:'PUT'}),{handle:authorHandle})
  await b('/social/handle',{handle:authorHandle},{method:'PUT',status:409})
  await b('/social/handle',{handle:followerHandle},{method:'PUT'})
  const [person]= (await b('/social/people?view=search&handle=@'+authorHandle)).items
  assert.deepEqual(person,{id:authorID,handle:authorHandle,name:'Smoke A',following:false})
  await b('/social/following/'+authorID,{},{method:'PUT'})
  await b('/social/following/'+authorID,{},{method:'PUT'})
  assert.equal((await b('/social/people?view=following')).items.length,1)
  assert.equal((await a('/social/people?view=followers')).items[0].handle,followerHandle)
  assert.deepEqual((await b('/social/feed')).items,[])
  await b(sharePath,undefined,{status:404})
  await b(sharePath,{revision:initialShare.revision},{method:'PUT',status:404})
  await a(sharePath,{revision:initialShare.revision-1},{method:'PUT',status:409})
  const publish={revision:initialShare.revision,caption:'One more set!'}
  const [post,duplicate]=await Promise.all([
    a(sharePath,publish,{method:'PUT'}),a(sharePath,publish,{method:'PUT'}),
  ])
  assert.deepEqual(post,duplicate)
  assert.deepEqual(post.workout,{name:w.name,day,minutes:finished.value.metrics.minutes,completedSets:1})
  assert.equal(post.caption,publish.caption)
  assert.equal((await b('/social/feed')).items[0].id,post.id)
  assert.deepEqual((await c('/social/feed')).items,[])
  const likePath='/social/posts/'+post.id+'/like'
  await c(likePath,{},{method:'PUT',status:404})
  for (let attempt=0;attempt<2;attempt++) {
    assert.deepEqual(await b(likePath,{},{method:'PUT'}),{liked:true,likeCount:1})
  }
  assert.deepEqual(await b(likePath,{},{method:'DELETE'}),{liked:false,likeCount:0})
  await b('/social/following/'+authorID,{},{method:'DELETE'})
  assert.deepEqual((await b('/social/feed')).items,[])
  await b(likePath,{},{method:'PUT',status:404})
  await b(sharePath,{},{method:'DELETE'})
  assert.equal((await a(sharePath)).post.id,post.id)
  await a(sharePath,{},{method:'DELETE'})
  assert.equal((await a(sharePath)).post,null)
  assert.equal((await a('/workouts/'+w.id)).notes,'Private workout notes')
  const reshare=await a(sharePath,publish,{method:'PUT'})
  assert.notEqual(reshare.id,post.id)
  await mutate(a,'entry.put',day,0,{kind:'checkin',value:{sleep:7.5}})
  assert.deepEqual((await a('/dashboard')).entries.find(e=>e.kind==='checkin').value,{sleep:7.5})
  const data=await readFile(new URL('../apps/web/public/icon-192.png',import.meta.url))
  if(process.env.VERO_TEST_PHOTO_STORAGE==='true'){
    const photo=await a('/progress-photos',{day,angle:'Front',data:data.toString('base64')},{status:201})
    assert.equal((await a('/progress-photos')).length,1)
    await b('/progress-photos/'+photo.id,undefined,{status:404})
    const image=await a('/progress-photos/'+photo.id,undefined,{raw:true})
    assert.match(image.headers.get('content-type'),/image\/png/)
    assert.match(image.headers.get('cache-control'),/no-store/)
    await a('/progress-photos/'+photo.id,{},{method:'DELETE'})
    assert.equal((await a('/progress-photos')).length,0)
  }else{
    await a('/progress-photos',{day,angle:'Front',data:data.toString('base64')},{status:503})
    assert.equal((await a('/progress-photos')).length,0)
  }
  await a('/coach',{message:'Review my training'},{status:403})
  await a('/admin',undefined,{status:403})
  const planEntry={id:key(),name:'Smoke program',start:day,weeks:4,active:true,revision:0,days:[{id:'saturday',name:'Bench day',weekday:6,minutes:45,movements:[w.movements[0]]}]}
  const plan=await mutate(a,'entry.put',planEntry.id,0,{kind:'program',value:planEntry})
  const startMs=Date.parse(plan.value.value.start+'T12:00:00Z')
  const delta=(6-((new Date(startMs).getUTCDay()+6)%7+1)+7)%7
  const plannedDate=new Date(startMs+(delta+7)*86400000).toISOString().slice(0,10)
  const occurrence=[planEntry.id,'saturday',plannedDate].join('-')
  const scheduledWorkout={...w,id:key(),day:plannedDate,started:Date.now(),occurrence,programVersion:1}
  const scheduled=await mutate(a,'workout.put',scheduledWorkout.id,0,scheduledWorkout)
  assert.equal(scheduled.value.occurrence,occurrence)
  await mutate(a,'workout.delete',scheduledWorkout.id,1,null)
  await mutate(a,'entry.put',planEntry.id,1,{kind:'program',value:{...plan.value.value,name:'Revised smoke program'}})
  const dash=await a('/dashboard')
  assert.equal(dash.entries.find(e=>e.kind==='program').revision,2)
  assert.equal(dash.entries.find(e=>e.kind==='program-version').value.name,'Smoke program')
  assert.equal(dash.workouts[0].metrics.volume,440)
  await a('/auth/logout',{})
  await a('/dashboard',undefined,{status:401})
  await a('/auth/login',{email:accountA,password})
  assert.equal((await a('/dashboard')).workouts[0].id,w.id)
  await mutate(a,'workout.delete',w.id,finished.value.revision,null)
  assert.deepEqual((await a('/social/feed')).items,[])
  await a('/social/posts/'+reshare.id+'/like',{},{method:'PUT',status:404})
  console.log('Passed account access, workouts, check-ins, plan revisions, workout sharing, follower visibility, and likes.')
}finally{
  if(aReady)await a('/me',{password},{method:'DELETE'})
  if(bReady)await b('/me',{password},{method:'DELETE'})
  if(cReady)await c('/me',{password},{method:'DELETE'})
}
