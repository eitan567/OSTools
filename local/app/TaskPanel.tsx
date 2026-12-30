import {tr} from './language'
import {useEffect,useRef,useState} from 'react'

type Phase='Waiting'|'Running'|'Pausing'|'Paused'|'Stopping'|'Stopped'|'Done'|'Failed'
type Task={id:number,label:string,total:number,done:number,stage:string,phase:Phase}
export type Progress={
 before:(stage:string)=>Promise<void>
 completed:(count:number)=>void
}
type Entry={task:Task,keys:string[],run:(progress:Progress)=>Promise<void>}
const stopped=Symbol('stopped')
const finished=(t:Task)=>['Done','Stopped','Failed'].includes(t.phase)

export function useTaskQueue(note:(s:string)=>void){
 const [tasks,setTasks]=useState<Task[]>([])
 const [paused,setPaused]=useState(false)
 const state=useRef({next:1,waiting:[] as Entry[],active:null as Entry|null,paused:false,wake:null as (()=>void)|null,closed:false})
 const q=state.current
 useEffect(()=>{
  q.closed=false
  return ()=>{q.closed=true;q.waiting=[];q.wake?.()}
 },[q])
 function update(task:Task,change:Partial<Task>){
  Object.assign(task,change)
  const snapshot={...task}
  if(!q.closed)setTasks(old=>old.map(t=>t.id===snapshot.id?snapshot:t))
 }
 async function pump(){
  if(q.active||q.closed||q.paused)return
  const job=q.waiting.shift()
  if(!job)return
  q.active=job
  const {task}=job
  update(task,{phase:'Running',stage:'Starting…'})
  try{
   await job.run({
    async before(stage){
     if(q.paused&&task.phase!=='Stopping'&&!q.closed){
      update(task,{phase:'Paused',stage})
      await new Promise<void>(resolve=>{q.wake=resolve})
      q.wake=null
     }
     if(q.closed||task.phase==='Stopping')throw stopped
     update(task,{stage,phase:'Running'})
    },
    completed(done){update(task,{done})}
   })
   update(task,{phase:'Done',done:task.total,stage:'Completed'})
   note(task.label+' · '+task.total+' completed')
  }catch(e){
   const cancelled=e===stopped
   const stage=cancelled?'Completed work is saved':task.stage+' · '+(e instanceof Error?e.message:String(e))
   update(task,{phase:cancelled?'Stopped':'Failed',stage})
   if(!q.closed)note(task.label+' · '+(cancelled?'Stopped':stage))
  }finally{
   q.active=null
   void pump()
  }
 }
 function add(label:string,total:number,keys:string[],run:Entry['run']){
  const occupied=new Set([...(q.active?.keys||[]),...q.waiting.flatMap(j=>j.keys)])
  if(keys.some(key=>occupied.has(key)))throw Error('A selected file is already queued for this operation.')
  const task:Task={id:q.next++,label,done:0,total,phase:'Waiting',stage:'Queued'}
  q.waiting.push({task,keys,run})
  setTasks(old=>[...old.filter(t=>!finished(t)),{...task},...old.filter(finished).slice(0,49)])
  void pump()
 }
 function cancel(id:number){
  const index=q.waiting.findIndex(j=>j.task.id===id)
  if(index!==-1){
   const [entry]=q.waiting.splice(index,1)
   update(entry.task,{phase:'Stopped',stage:'Cancelled before starting'})
  }else if(q.active?.task.id===id){
   update(q.active.task,{phase:'Stopping'})
   q.wake?.()
  }
 }
 function toggle(){
  q.paused=!q.paused
  setPaused(q.paused)
  if(q.active&&q.active.task.phase!=='Stopping')update(q.active.task,{phase:q.paused?'Pausing':'Running'})
  if(!q.paused){q.wake?.();void pump()}
 }
 return {tasks,paused,toggle,cancel,add,count:tasks.filter(t=>!finished(t)).length,
  clear:()=>setTasks(old=>old.filter(t=>!finished(t)))}
}

export function TaskPanel({queue}:{queue:ReturnType<typeof useTaskQueue>}){
 const {tasks,paused,toggle,cancel,count,clear}=queue
 return <div className="taskList">
 <div className="queueActions">
 <small>{tr("Keep this window open. Pause and stop take effect between requests.")}</small>
 <button disabled={!paused&&!count} onClick={toggle}>{paused?'Resume':'Pause'}</button>
 <button disabled={!tasks.some(finished)} onClick={clear}>{tr("Clear finished")}</button>
 </div>
 {!tasks.length&&<p>{tr("Generation, analysis and upscaling jobs will appear here.")}</p>}
 {tasks.map(task=><div className="job" key={task.id} data-phase={task.phase}>
 <div><strong>{task.label}</strong><small>{task.stage}</small></div>
 <div><span>{task.phase} · {task.done}/{task.total}</span>
 <progress aria-label={task.label} value={task.done} max={task.total}/></div>
 {!finished(task)&&<button disabled={task.phase==='Stopping'} onClick={()=>cancel(task.id)}>{task.phase==='Waiting'?'Cancel':'Stop'}</button>}
 </div>)}
 </div>
}
