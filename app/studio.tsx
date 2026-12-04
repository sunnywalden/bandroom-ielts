'use client'
import {useEffect,useRef,useState} from 'react'
import {Activity,ArrowLeft,ArrowRight,ArrowUpRight,AudioLines,BookOpen,Check,CheckCheck,ChevronDown,ChevronRight,Clock3,Cloud,CloudOff,FileText,Flag,Inbox,Layers3,LayoutDashboard,NotebookPen,RefreshCw,SlidersHorizontal,Target} from 'lucide-react'
import {FieldArt,Mark} from './art'
import NavigationGuardModal from '../components/NavigationGuard'
import TrackSwitcher from '../components/TrackSwitcher'
import {targets,overallTarget} from './goals'
import {brief,budgets,dayStamp,english,initial,labels,notes,oldOrder,oldResults,part3,stages,writings,type Entry,type Ledger,type Stage} from './ledger'
import {getExercises,getLesson,hasLesson,registerExtraLessons,type Lesson} from './curriculum'
import Speaking from './speaking'
import Exercise from './exercise'
import EntryHistory from './entry-history'
import ReviewRequest from './review-request'
import BackupPanel from './backup-panel'
import Reports, { type GoalTargets, type ReportState, type WeeklyMinutesSummary } from './reports'
import AttemptFeedback,{FeedbackProvider,UnmatchedFeedback,FeedbackIdentificationStatus,taskReason} from './attempt-feedback'
import {PronunciationProfilePanel} from './pronunciation-coach'
import PronunciationWorkbench from './pronunciation-workbench'
import {SpeakingProgressPanel,WeeklySpeakingCard} from './speaking-progress-panel'
import {requestJSON} from './request-json'
import {accessLoginUrl,accessLogoutUrl,currentReturnPath} from './auth-gate'
import {newClientId} from './client-id'
import {clearLocalClips} from './speaking-draft'
import {clearUploadQueue} from './speaking-queue'
import {addsReviewableAnswer,type AutomationStatus,type CoachFeedback,type ReviewLink,type ReviewTaskStatus,type WritingRecheckStatus} from './feedback-model'
import {useDraft} from './use-draft'
import {FAST_POLL_MS,nextPollDelay} from './review-polling'

const tabs=[['home','今日练习',LayoutDashboard],['pronunciation','发音纠正',AudioLines],['history','学习档案',BookOpen],['notes','错题手记',NotebookPen],['report','阶段评估',Activity]] as const
type Tab=typeof tabs[number][0]|'lesson'|'settings'
const titles:Record<Tab,[string,string,string]>={home:['Study desk','今日练习','从上次停下的地方继续，每次专注一道题。'],pronunciation:['Pronunciation studio','发音纠正','先练听辨（HVPT），再看构音动作与语调轮廓跟读。'],lesson:['Practice room','练习室',''],history:['Learning archive','学习档案','查阅每一课的提交记录、独立首稿与二稿。'],notes:['Correction notebook','错题手记','用一个新句子，检验容易反复出现的表达。'],report:['Progress review','阶段评估','按实际学习日期回看证据，每七天一个观察窗口。'],settings:['Study preferences','训练设置','确认考试类型，查看课程的预算和评估规则。']}
type Feedback=CoachFeedback
type Snapshot=ReportState
type Checkpoint={account:string;displayName?:string;revision:number;state:Snapshot|null}
const initialsOf=(name:string)=>{const parts=name.trim().split(/\s+/).filter(Boolean);if(!parts.length)return 'L';if(parts.length===1)return parts[0].slice(0,2).toUpperCase();return (parts[0][0]+parts[parts.length-1][0]).toUpperCase()}
type SaveReply={revision:number;error?:string;attemptId?:string;submissionKey?:string;sourceId?:string}
const reviewFields=['speakingPart2','speakingFollowup','speakingMock','speakingReview','vocabUse','readQ0','readQ1','writeOriginal','writeRevision','reviewMemo']
const ACTIONABLE_BLOCKED=new Set(['temporary_read_failure','recording_missing','recording_digest_mismatch','analysis_required'])
const pendingPrefix=(account:string)=>'bandroom.pending-submission.'+encodeURIComponent(account)+'.'
const sendCheckpoint=(account:string,body:string)=>requestJSON<SaveReply|null>('/api/state',{
 method:'PUT',redirect:'manual',headers:{'Content-Type':'application/json','X-Bandroom-Account':account},body,
})
const readCheckpoint=()=>requestJSON<Checkpoint>('/api/state',{cache:'no-store',redirect:'manual'})
function clearPending(key:string,body:string){
 try{if(localStorage.getItem(key)===body)localStorage.removeItem(key)}catch{/* A successful server receipt is authoritative. */}
}

function Emblem({small=false}:{small?:boolean}){return <div className={'emblem '+(small?'small':'')}><Mark/></div>}
function pill(txt:string,active=false){return <span className={'pill '+(active?'live':'')}>{active&&<i/>}{txt}</span>}
function dayName(s:Ledger){return 'Day '+String(s.day).padStart(2,'0')}
function Goals({goalMap=targets}:{goalMap?:GoalTargets}){return <div className="target-grid">{Object.entries(goalMap).map(([a,b])=><div key={a}><span>{a}</span><strong>{b.toFixed(1)}</strong></div>)}</div>}
const IELTS_TAB_PATHS:Record<Tab,string>={home:'/ielts',lesson:'/ielts/lesson',history:'/ielts/archive',notes:'/ielts/notes',report:'/ielts/report',settings:'/ielts/settings',pronunciation:'/ielts'}
function ieltsTabFromPath(pathname:string,fallback:Tab):Tab{
 if(pathname==='/ielts/lesson')return 'lesson'
 if(pathname==='/ielts/archive')return 'history'
 if(pathname==='/ielts/notes')return 'notes'
 if(pathname==='/ielts/report')return 'report'
 if(pathname==='/ielts/settings')return 'settings'
 if(pathname==='/ielts')return 'home'
 return fallback
}
export default function Studio({initialTab='home'}:{initialTab?:Tab}={}){
 const [s,setS]=useState<Snapshot>(initial); const live=useRef<Snapshot>(s),rev=useRef(0),busy=useRef(false)
 const [tab,setTab]=useState<Tab>(()=>typeof window!=='undefined'?ieltsTabFromPath(window.location.pathname,initialTab):initialTab),[sync,setSync]=useState<'load'|'ok'|'write'|'fail'|'conflict'|'auth'>('load'),[error,setError]=useState(''),[pending,setPending]=useState(false)
 const [account,setAccount]=useState(''),[displayName,setDisplayName]=useState(''),[locked,setLocked]=useState(false),[refreshKey,setRefreshKey]=useState(0)
 const [authReason,setAuthReason]=useState('')
 const [historyDay,setHistoryDay]=useState(11),[feedback,setFeedback]=useState<Feedback[]>([]),[coachError,setCoachError]=useState(false)
 const [reviewLinks,setReviewLinks]=useState<ReviewLink[]>([])
 const [reviewTasks,setReviewTasks]=useState<ReviewTaskStatus[]>([])
 const [rechecks,setRechecks]=useState<WritingRecheckStatus[]>([])
 const [automation,setAutomation]=useState<AutomationStatus|undefined>(undefined)
 const [note,setNote]=useState(0),[reply,setReply]=useState(''),[result,setResult]=useState<boolean|null>(null),[check,setCheck]=useState(false),[showPacket,setShowPacket]=useState(false)
 const [goalsState,setGoalsState]=useState<{exam:'Academic'|'General Training';listening:number;reading:number;writing:number;speaking:number;overall:number;targetDate:string}>({
  exam:'Academic',listening:targets.Listening,reading:targets.Reading,writing:targets.Writing,speaking:targets.Speaking,overall:overallTarget,targetDate:'2026-12-22',
 })
 const [weeklyMinutes,setWeeklyMinutes]=useState<WeeklyMinutesSummary|null>(null)
 const [goalSaving,setGoalSaving]=useState(false),[goalMsg,setGoalMsg]=useState('')
 const navigate=(page:Tab)=>{
  setTab(page);setCheck(false);setShowPacket(false)
  if(typeof window!=='undefined'){
   if(window.location.pathname.startsWith('/ielts')&&page!=='pronunciation'){
    const nextPath=IELTS_TAB_PATHS[page]
    if(nextPath&&window.location.pathname!==nextPath)window.history.pushState({ieltsTab:page},'',nextPath)
   }
   window.scrollTo({top:0,behavior:'instant'})
  }
 }
 useEffect(()=>{
  const onPop=()=>{if(typeof window!=='undefined'&&window.location.pathname.startsWith('/ielts'))setTab(ieltsTabFromPath(window.location.pathname,initialTab))}
  window.addEventListener('popstate',onPop)
  return ()=>window.removeEventListener('popstate',onPop)
 },[initialTab])
 const revisionAtRead=useRef<number|null>(null), activeAccount=useRef(''),accessLocked=useRef(false)
 const coachRead=useRef(0),coachBusy=useRef(false)
 // V3 A4: only 401 / an Access redirect means "log in again". A 403 with a
 // stable identity reason (not_allowed, pending_approval, suspended,
 // identity_conflict, workplace_not_entitled, owner_scope_required) must NOT
 // be drawn as an expired-session card.
 const IDENTITY_REASONS=new Set(['not_allowed','pending_approval','suspended','identity_conflict','owner_scope_required','workplace_not_entitled'])
 const authFailure=(response:Response,data:unknown):string|null=>{
  if(response.type==='opaqueredirect'||response.status===401)return 'login_required'
  const code=data&&typeof data==='object'&&'error' in data?(data as {error?:unknown}).error:undefined
  if(response.status===403&&typeof code==='string'&&IDENTITY_REASONS.has(code))return code
  if(response.status===503&&code==='auth_unavailable')return 'service_unavailable'
  return null
 }
 function denyAccess(reason:string){
  accessLocked.current=true;setLocked(true);setSync('auth');setAuthReason(reason)
  setError(reason==='login_required'?'登录已过期。请重新登录，再读取进度。':'')
  // The hidden speaking surface must stop capturing when authentication drops.
  if(typeof window!=='undefined')window.dispatchEvent(new Event('bandroom:access-locked'))
 }
 function lockAccess(message='登录已过期。请重新登录，再读取进度。'){denyAccess('login_required')}
 async function refreshCoach(){
  if(coachBusy.current||!activeAccount.current)return
  coachBusy.current=true
  const read=++coachRead.current,owner=activeAccount.current
  try{
   const {response:res,data:c}=await requestJSON<{account:string;extras:Record<string,Lesson>;feedback:Feedback[];reviewLinks?:ReviewLink[];reviewTasks?:ReviewTaskStatus[];rechecks?:WritingRecheckStatus[];automation?:AutomationStatus}>('/api/coach',{cache:'no-store',redirect:'manual'})
   if(read!==coachRead.current||owner!==activeAccount.current)return
   const denied=authFailure(res,c);if(denied){denyAccess(denied);return}
   if(!res.ok)throw Error()
   if(c?.account!==owner){lockAccess('登录账号已改变。请重新读取进度，核对当前账号。');return}
   if(!c||!c.extras||typeof c.extras!=='object'||!Array.isArray(c.feedback)||c.feedback.some(f=>!f||typeof f.id!=='string'||typeof f.attempt!=='string'||typeof f.feedback!=='string'))throw Error()
   registerExtraLessons(c.extras||{});setFeedback(c.feedback||[]);if(Array.isArray(c.reviewLinks))setReviewLinks(current=>[...c.reviewLinks!,...current.filter(row=>!c.reviewLinks!.some(job=>job.id===row.id))]);setReviewTasks(Array.isArray(c.reviewTasks)?c.reviewTasks:[]);setRechecks(Array.isArray(c.rechecks)?c.rechecks:[]);setAutomation(c.automation);setCoachError(false)
  }catch{if(read===coachRead.current&&owner===activeAccount.current)setCoachError(true)}finally{coachBusy.current=false}
 }
 async function refresh(){
  if(busy.current)return
  busy.current=true;setSync('load');setError('')
  let recovering=false;
  try{
   let {response:res,data}=await readCheckpoint()
   if(!res.ok){const denied=authFailure(res,data);if(denied)denyAccess(denied);else setSync('fail');return}
   if(!data?.account||!Number.isSafeInteger(data.revision)||data.revision<0||(data.state&&data.state.version!==1))throw Error()
   let recoveryMessage='';
   const owner=data.account, prefix=pendingPrefix(owner);
   if(activeAccount.current && activeAccount.current!==owner){
    lockAccess('登录账号已改变。请重新读取进度，核对当前账号。')
   }
   let pendingKeys:string[]=[];
   try{pendingKeys=Object.keys(localStorage).filter(key=>key.startsWith(prefix))}catch{/* Storage may be unavailable. */}
   recovering=pendingKeys.length>0;
   for(const key of pendingKeys){
    const body=localStorage.getItem(key);
    if(!body)continue;
    const submitted=await sendCheckpoint(owner,body);
    const denied=authFailure(submitted.response,submitted.data);
    if(denied||submitted.response.status===428){denyAccess(denied??'login_required');return}
    if(submitted.response.ok&&submitted.data?.submissionKey===key.slice(prefix.length)&&submitted.data?.attemptId){
     clearPending(key,body);
    }else if([400,409,413,415,422].includes(submitted.response.status)&&submitted.data?.error){
     clearPending(key,body);
     recoveryMessage='上一份提交未保存。云端进度已重新读取，草稿和设备录音可用于重新提交。';
    }else{
     setError('上一份提交仍待确认，录音和草稿已保留。请重新读取进度。');
     setSync('conflict');return
    }
   }
   if(recovering){
    ({response:res,data}=await readCheckpoint());
    const denied=authFailure(res,data);if(denied){denyAccess(denied);return}
    if(res.ok&&data?.account!==owner){lockAccess('登录账号已改变。请重新读取进度，核对当前账号。');return}
    if(!res.ok||!Number.isSafeInteger(data.revision)||data.revision<0||(data.state&&data.state.version!==1))throw Error();
   }
   const next:Snapshot=data.state??initial()
   const switched=activeAccount.current!==data.account, changed=rev.current!==data.revision
   if(switched){
    registerExtraLessons({});setFeedback([]);setReviewLinks([]);setHistoryDay(next.day);navigate('home');setReply('');setResult(null)
    // MT-5 (G11): wipe locally cached voice clips so the previous account's
    // recordings are not left readable on a shared browser after a switch.
    // Security review: await the wipe and retry on failure rather than
    // fire-and-forget; a failed clear must not silently leave clips behind.
    // The upload queue stages the same recording bytes, so it is wiped too.
    // Only wipe on a genuine switch from a *known* previous account. On first
    // load / same-account remount activeAccount.current is still empty — wiping
    // there would erase the current learner's retained clips and (with a
    // blocked IndexedDB) stall the first render behind the retry timeouts.
    if(activeAccount.current){
      for(let attempt=0;attempt<3;attempt++){if(await clearLocalClips())break;}
      for(let attempt=0;attempt<3;attempt++){if(await clearUploadQueue())break;}
    }
   }
   const previous=live.current
   const differentLesson=next.day!==previous.day||next.stage!==previous.stage||
     next.finished!==previous.finished||JSON.stringify(next.entries[next.day])!==JSON.stringify(previous.entries[previous.day])
   if(switched||(changed&&differentLesson)){
    setCheck(false);setRefreshKey(k=>k+1)
   }
   live.current=next;rev.current=data.revision;activeAccount.current=data.account;revisionAtRead.current=data.revision
   accessLocked.current=false;setAccount(data.account);setDisplayName(data.displayName??'');setS(next);setLocked(false);setSync('ok');if(recoveryMessage)setError(recoveryMessage);void refreshCoach()
  }catch{
   setSync(recovering?'conflict':'fail');
   if(recovering)setError('上一份提交仍待确认，录音和草稿已保留。请重新读取进度。');
  }finally{busy.current=false}
 }
 // Initial subscription to the external, authenticated checkpoint.
 // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
 useEffect(()=>{void refresh()},[])
 useEffect(()=>{
  if(!account||locked)return
  let cancelled=false
  requestJSON<{goals?:{exam:'Academic'|'General Training';listening:number;reading:number;writing:number;speaking:number;overall:number;targetDate:string|null};weeklyMinutes?:WeeklyMinutesSummary}>('/api/goals',{cache:'no-store',redirect:'manual'})
   .then(({response,data})=>{
    if(cancelled||!response.ok||!data?.goals)return
    setGoalsState({
     exam:data.goals.exam,
     listening:data.goals.listening,
     reading:data.goals.reading,
     writing:data.goals.writing,
     speaking:data.goals.speaking,
     overall:data.goals.overall,
     targetDate:data.goals.targetDate??'',
    })
    if(data.weeklyMinutes)setWeeklyMinutes(data.weeklyMinutes)
   }).catch(()=>{/* Keep default fallback goals when offline or in mocked tests. */})
  return ()=>{cancelled=true}
 },[account,locked])
 async function saveGoals(){
  if(!account||goalSaving)return
  setGoalSaving(true);setGoalMsg('')
  try{
   const res=await requestJSON<{goals?:typeof goalsState;error?:string}>('/api/goals',{
    method:'PUT',
    headers:{'Content-Type':'application/json','X-Bandroom-Account':account},
    body:JSON.stringify({
     exam:goalsState.exam,
     listening:goalsState.listening,
     reading:goalsState.reading,
     writing:goalsState.writing,
     speaking:goalsState.speaking,
     overall:goalsState.overall,
     targetDate:goalsState.targetDate?/^\d{4}-\d{2}-\d{2}$/.test(goalsState.targetDate)?goalsState.targetDate:null:null,
    }),
   })
   if(res.response.ok)setGoalMsg('个人目标已保存。')
   else setGoalMsg('目标保存失败，请检查分值或刷新重试。')
  }catch{setGoalMsg('目标保存失败，请检查网络连接。')}
  finally{setGoalSaving(false)}
 }
 const liveTargets:GoalTargets={Listening:goalsState.listening,Reading:goalsState.reading,Writing:goalsState.writing,Speaking:goalsState.speaking}
 // A locked tab must not stay locked after the session recovers elsewhere:
 // production login lives at edge Access, so a new tab can silently succeed
 // while this tab keeps showing the wall (2026-11-30 owner report). Re-read the
 // checkpoint on focus/visibility and on a gentle visible-tab interval; hidden
 // tabs never poll. Same recovery covers the connection wall (sync 'fail').
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(!locked&&sync!=='fail')return
  const recheck=()=>{if(document.visibilityState==='visible')void refresh()}
  window.addEventListener('focus',recheck)
  document.addEventListener('visibilitychange',recheck)
  const timer=setInterval(recheck,60_000)
  return ()=>{window.removeEventListener('focus',recheck);document.removeEventListener('visibilitychange',recheck);clearInterval(timer)}
 },[locked,sync])
 // One read-only subscription for the page. It never refreshes drafts or advances the checkpoint.
 const pendingTaskCount=reviewTasks.filter(task=>['queued','running','retry_wait'].includes(task.state)).length;
 const runningTaskCount=reviewTasks.filter(task=>task.state==='running').length;
 const inFlightTaskCount=reviewTasks.filter(task=>task.state==='queued'||task.state==='running').length
  +rechecks.filter(row=>row.state==='queued'||row.state==='running').length;
 const unresolvedLinkCount=reviewLinks.filter(link=>!feedback.some(row=>row.attempt===link.id)).length;
 const completedUnfetched=reviewTasks.filter(task=>task.state==='completed'&&!feedback.some(row=>row.attempt===task.attemptId)).length;
 // P0-1 inbox: completed-but-unfetched, needs_attention and blocked tasks with a
 // learner action. Consent/DSR blocks only show a reason and are not counted.
 const inboxTasks=reviewTasks.filter(task=>task.state==='needs_attention'
  ||(task.state==='completed'&&!feedback.some(row=>row.attempt===task.attemptId))
  ||(task.state==='blocked'&&ACTIONABLE_BLOCKED.has(task.lastError??'')))
 const inboxDay=(task:ReviewTaskStatus)=>reviewLinks.find(link=>link.id===task.attemptId)?.day
 const inboxLabel=(task:ReviewTaskStatus)=>{
  if(task.state==='completed')return '结果待读取'
  if(task.state==='needs_attention')return '自动批改未完成'
  if(task.state==='blocked')return '原录音不可用'
  if(task.state==='queued')return '排队中'
  if(task.state==='running')return '分析中'
  return '等待重试'
 }
 const [inboxSeen,setInboxSeen]=useState<Record<string,number>>({})
 useEffect(()=>{
  try{const raw=localStorage.getItem('bandroom.inbox.seen.'+encodeURIComponent(account));const parsed=raw?JSON.parse(raw) as unknown:null;setInboxSeen(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed as Record<string,number>:{})}catch{setInboxSeen({})}
 },[account])
 function markInboxSeen(){
  const next={...inboxSeen}
  for(const task of inboxTasks)next[task.id]=task.updatedAt
  setInboxSeen(next)
  // Best effort only: server state stays authoritative and nothing is hidden.
  try{localStorage.setItem('bandroom.inbox.seen.'+encodeURIComponent(account),JSON.stringify(next))}catch{/* Storage may be unavailable. */}
 }
 // P0-1: polling lifecycle. Backoff 3→5→10→30→60→300s; after 30 minutes it
 // degrades to a visible 5-minute check instead of silently stopping. While the
 // page is hidden it pauses; becoming visible refreshes immediately. A
 // disconnected automation is floored at 60s.
 const pollSince=useRef<number|null>(null),pollStep=useRef(0),pollActive=useRef(false),pollInFlight=useRef(0);
 const [pollDegraded,setPollDegraded]=useState(false);
 useEffect(()=>{
  if(!account||locked)return
  const active=pendingTaskCount>0||unresolvedLinkCount>0||completedUnfetched>0||inFlightTaskCount>0
  if(active&&!pollActive.current){pollStep.current=0;if(pollSince.current===null)pollSince.current=Date.now()}
  if(!active){pollSince.current=null;pollStep.current=0;setPollDegraded(false)}
  // A new submission starts a fresh fast-poll window even mid-episode.
  if(inFlightTaskCount>pollInFlight.current){pollSince.current=Date.now();pollStep.current=0}
  pollInFlight.current=inFlightTaskCount
  pollActive.current=active
  const connected=automation?.connected===true
  const disconnected=automation?.connected===false
  let disposed=false, timer:ReturnType<typeof setTimeout>|undefined
  const clear=()=>{if(timer)clearTimeout(timer);timer=undefined}
  const schedule=(delay:number)=>{if(disposed)return;clear();timer=setTimeout(tick,delay)}
  const nextDelay=()=>{
   const elapsed=pollSince.current===null?0:Date.now()-pollSince.current
   const next=nextPollDelay({elapsedMs:elapsed,step:pollStep.current,inFlight:inFlightTaskCount>0,connected,disconnected})
   if(!next.fast)pollStep.current++
   if(next.degraded!==pollDegraded)setPollDegraded(next.degraded)
   return next.delay
  }
  const tick=()=>{
   if(disposed)return
   if(document.visibilityState!=='visible'){schedule(30_000);return}
   void refreshCoach()
   schedule(nextDelay())
  }
  const wake=()=>{
   if(disposed||document.visibilityState!=='visible')return
   pollStep.current=0
   void refreshCoach()
   schedule(disconnected?60_000:connected&&inFlightTaskCount>0?FAST_POLL_MS:3_000)
  }
  if(active)schedule(disconnected?60_000:connected&&inFlightTaskCount>0?FAST_POLL_MS:3_000)
  window.addEventListener('focus',wake);document.addEventListener('visibilitychange',wake)
  // This is a request-generation counter, intentionally read at cleanup (not a DOM ref).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return ()=>{disposed=true;clear();window.removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake);coachRead.current++}
 // refreshCoach reads the current account through its ref.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[account,locked,pendingTaskCount,runningTaskCount,inFlightTaskCount,unresolvedLinkCount,completedUnfetched,automation?.connected,reviewLinks.length,feedback.length])
 async function persist(make:(prev:Snapshot)=>Snapshot,forReview=false){
  if(accessLocked.current||busy.current||revisionAtRead.current===null||!activeAccount.current||sync==='conflict'||sync==='auth'||sync==='load')return false
  busy.current=true;setPending(true);setError('');setSync('write')
  try {
   const next=make(live.current)
   const expectedRevision=rev.current+(JSON.stringify(next)===JSON.stringify(live.current)?0:1)
   const owner=activeAccount.current, day=live.current.day;
   const submissionKey=forReview&&expectedRevision!==rev.current?newClientId():undefined;
   const body=JSON.stringify({revision:rev.current,state:next,submissionKey});
   if(new TextEncoder().encode(body).length>=1024*1024){
    setSync('fail');setError('课程记录已接近单次保存上限（1 MiB）。请先导出备份并清理不再需要的草稿后再试。');return false
   }
   const recoveryKey=submissionKey?pendingPrefix(owner)+submissionKey:undefined;
   if(recoveryKey){
    try{localStorage.setItem(recoveryKey,body)}catch{
     setSync('fail');setError('浏览器无法保留本次提交凭据。请保留草稿和录音，释放存储空间后重试。');return false
    }
   }
   // One exact replay also recovers a successful commit whose response was lost.
   let result;
   try{result=await sendCheckpoint(owner,body)}catch{result=await sendCheckpoint(owner,body)}
   const {response:r,data}=result
   if(!r.ok){
    if(recoveryKey&&[400,409,413,415,422].includes(r.status)&&data?.error)clearPending(recoveryKey,body);
    const denied=authFailure(r,data)
    if(r.status===428)lockAccess('登录账号已经更新。请重新读取进度，核对当前账号。')
    else if(denied)denyAccess(denied)
    else if(r.status===409){if(!accessLocked.current)setSync('conflict');setError('云端记录已经更新。请先保留当前草稿，再读取最新进度。')}
    else{if(!accessLocked.current)setSync(submissionKey&&r.status>=500?'conflict':'fail');setError(r.status===422?
      (data?.error==='recording_not_found'?'录音尚未在云端找到。请保留录音并重新提交。':data?.error==='recording_question_mismatch'?'录音与本题或已有回答不符。请保留录音并读取最新进度。':'此提交与当前课程记录不符。请保留草稿，并读取最新进度。'):
      `进度保存失败（${r.status}），录音和草稿已保留，请重试。`)}
    return false
   }
   if(!data||!Number.isSafeInteger(data.revision)||data.revision!==expectedRevision)throw Error('Invalid save acknowledgement')
   if(recoveryKey){
    if(data.submissionKey!==submissionKey||!data.attemptId||!data.sourceId)throw Error('Invalid submission receipt');
    const link={id:data.attemptId,sourceId:data.sourceId,day};
    clearPending(recoveryKey,body);
    setReviewLinks(links=>[...links.filter(row=>row.id!==link.id),link]);
   }
   live.current=next;rev.current=data.revision;setS(next);if(!accessLocked.current)setSync('ok');return true
  }catch{if(!accessLocked.current)setSync('conflict');setError('保存结果尚未确认。请保留草稿，再读取云端记录以核对。');return false}
  finally{busy.current=false;setPending(false)}
 }
 const entry=s.entries[s.day]||{}, topic=getLesson(s.day),stage=s.stage,order=s.day===11?oldOrder:stages
 const [memo,setMemo]=useDraft(account,"fieldnotes."+s.day+".review.memo",entry.reviewMemo||'')
 const mins=budgets(s.day,s.started[s.day]||dayStamp(),getExercises(s.day)?.fullEssay), cap=Object.values(mins).reduce((a,b)=>a+b,0)
 const stageDone=(st:Stage,e:Entry=entry)=>s.finished||(s.day===11&&['vocab','listen','read','write'].includes(st))||(st==='speak'?e.speakingComplete==='yes':e[st+'Done']==='1')
 const save=async(patch:Entry)=>{
  // Recording uploads finish asynchronously. A late response belongs to the account and exercise that started it.
  if(activeAccount.current!==account || live.current.day!==s.day || live.current.stage!==stage || live.current.finished)return false
  return persist(prev=>{
   const d=prev.day,e=prev.entries[d]||{},p={...patch}
   for(const k of ['vocabRecall','vocabUse','listenQ0','listenQ1','readQ0','readQ1','writeOriginal','writeRevision'])
    if(p[k]!==undefined&&e[k]===undefined)p['_date_'+k]=dayStamp()
   const doneKey=stage==='speak'?'speakingComplete':stage+'Done'
   if(p[doneKey]&&!e[doneKey])p['_date_'+labels[stage]]=dayStamp()
   return {...prev,entries:{...prev.entries,[d]:{...e,...p}}}
  },reviewFields.some(field=>patch[field]!==undefined&&patch[field]!==entry[field]&&addsReviewableAnswer(field,patch[field])))
 }
 const advance=async()=>{const prev=live.current, current=prev.entries[prev.day]||{};if(!stageDone(prev.stage,current))return;const to=order[order.indexOf(prev.stage)+1];if(to)await persist(p=>({...p,stage:to}))}
 async function start(){const next=s.day+1;if(!s.finished||next>62||!hasLesson(next))return
 if(await persist(p=>({...p,day:next,stage:'speak',finished:false,started:{...p.started,[next]:dayStamp()}}))){navigate('lesson')}}
 const unsavedMemo=!entry.reviewMemo&&!!memo.trim()
 async function finish(){if(!check||unsavedMemo||s.stage!=='review'||!order.filter(st=>st!=='review').every(x=>stageDone(x)))return
 if(await persist(p=>({...p,finished:true,completed:[...new Set([...p.completed,p.day])],checked:{...p.checked,[p.day]:dayStamp()},entries:{...p.entries,[p.day]:{...p.entries[p.day],reviewMemo:entry.reviewMemo??''}}}))){navigate('home')}}
 function archive(d:number){setHistoryDay(d);navigate('history')}
 const done=s.completed.length, menu=tabs.find(x=>x[0]===tab),tabLabel=menu?.[1]||titles[tab][1]
 const statuses={ok:'进度已同步',write:'正在保存',load:'读取进度',conflict:'发现新版进度',fail:'连接待恢复',auth:'需要登录'}
 const nextReady=hasLesson(s.day+1)
 // V3 A4: reason-specific copy. Only login_required offers a login action;
 // identity failures explain the actual state and link to the administrator
 // contact path instead of looping through the edge login.
 const AUTH_COPY:Record<string,{title:string;body:string;login:boolean}> = {
  login_required:{title:'登录已过期，请重新登录后继续',body:'会话已过期或登录凭据无效。重新登录后会回到当前页面，未提交的草稿仍保留在本机。',login:true},
  not_allowed:{title:'这个邮箱还没有开通雅思学习空间',body:'请联系管理员开通后重试，或改用已开通的邮箱登录。',login:false},
  pending_approval:{title:'已提交，等待管理员批准',body:'管理员批准后即可进入。可以稍后刷新状态，不需要重新提交申请。',login:false},
  suspended:{title:'账号已暂停',body:'这个账号目前不能使用。请联系管理员了解原因；已有学习记录会按隐私政策保留。',login:false},
  identity_conflict:{title:'这个登录方式还没绑定到已有账号',body:'同一邮箱已存在另一种登录方式。为保护账号，不能用这个新身份直接进入；请联系管理员处理绑定。',login:false},
  service_unavailable:{title:'登录服务暂时不可用',body:'配置或数据服务暂时不可用。请稍后重试；如果持续出现，请联系管理员。',login:false},
 }
 const authCopy=AUTH_COPY[authReason]
 const loginGate=<section className="card pad" role={sync==='auth'?'region':'status'} aria-label={sync==='auth'?'登录状态':undefined} style={{maxWidth:540,margin:'12vh auto',lineHeight:1.7}}>
  <div className="eyebrow"><Emblem small/> Bandroom · 雅思备考</div>
  <h1 style={{margin:'12px 0'}}>{authCopy?.title??(sync==='load'?'正在读取学习进度':sync==='auth'?'登录学习空间':'重新连接学习空间')}</h1>
  {error&&<p role="status">{error}</p>}
  {authCopy&&<p>{authCopy.body}</p>}
  {!authCopy&&<p>{sync==='load'?'正在核对你的课程和最近一次提交。':'暂时无法核对云端记录。恢复连接后即可继续。'}</p>}
  <div className="actions" style={{marginTop:16}}>
  {sync==='auth'&&authCopy?.login&&<a className="primary" href={accessLoginUrl(currentReturnPath())}>登录学习空间</a>}
  {sync==='auth'&&!authCopy?.login&&<a className="secondary" href={accessLogoutUrl()}>用其他邮箱登录</a>}
  {sync!=='load'&&<button className="secondary" onClick={()=>void refresh()}>重新读取进度</button>}</div></section>
 if(!account)return <main>{loginGate}</main>
 const feedbackDay=tab==='history'?historyDay:s.day
 return <FeedbackProvider key={account} day={feedbackDay} entry={s.entries[feedbackDay]||{}} feedback={feedback.filter(f=>f.day===feedbackDay)} links={reviewLinks} tasks={reviewTasks} automation={automation} error={coachError} refresh={()=>void refreshCoach()} account={account} drillTakes={s.entries[feedbackDay]?.speakingDrillTakes} saveDrillTakes={!s.finished&&feedbackDay===s.day?(raw=>save({speakingDrillTakes:raw})):undefined} rechecks={rechecks}>{locked&&<main>{loginGate}</main>}<div className="app-shell" data-testid="app-shell" hidden={locked} inert={locked} style={locked?{display:'none'}:undefined}>
 <aside className="side"><button className="brand" onClick={()=>navigate('home')}><Emblem/><span><b>Bandroom</b><small>ENGLISH STUDIO</small></span></button>
 <TrackSwitcher active="ielts"/>
 <div className="nav-label">IELTS 备考</div><nav>{tabs.map(([id,title,Icon])=><button key={id} aria-current={tab===id||(tab==='lesson'&&id==='home')?'page':undefined} className={'nav-item '+((tab===id||(tab==='lesson'&&id==='home'))?'selected':'')} onClick={()=>navigate(id)}><Icon size={18}/>{title}</button>)}</nav>
 <div className="sidebar-bottom"><div className="sidebar-target"><span>MY PROGRAMME</span><b>IELTS <em>{goalsState.overall.toFixed(1)}</em></b><small>62 课时学习计划</small></div><button className={'nav-item '+(tab==='settings'?'selected':'')} onClick={()=>navigate('settings')}><SlidersHorizontal size={17}/>训练设置</button><div className="profile" title={displayName||'学习者'}><span>{initialsOf(displayName||'Learner')}</span><div><b>{displayName||'学习者'}</b><small>个人学习空间</small></div></div></div>
 </aside>
 <div className="main-column"><header className="topbar" data-testid="app-topbar"><span className="crumb"><span>Bandroom</span><ChevronRight size={13}/><span>IELTS 备考</span><ChevronRight size={13}/><b>{tabLabel}</b></span><span className="mobile-brand"><Emblem small/>Bandroom</span>
 {(inboxTasks.length>0||pollDegraded)&&<details className="inbox" onToggle={e=>{if(e.currentTarget.open)markInboxSeen()}}>
  <summary aria-label={'批改收件箱，'+inboxTasks.length+' 项待处理'}><Inbox size={15}/><span className="inbox-title">批改</span>{inboxTasks.length>0&&<span className="inbox-count">{inboxTasks.length}</span>}</summary>
  <div className="inbox-panel">
   <div className="inbox-head"><strong>批改收件箱</strong><button type="button" className="text-btn" onClick={()=>void refreshCoach()}>立即刷新</button></div>
   {pollDegraded&&<p className="inbox-note">自动刷新已降频（每 5 分钟检查一次）。结果不会丢失，回到本页会立即刷新。</p>}
   {automation?.connected===false&&<p className="inbox-note">批改服务当前未连接；任务会保留，恢复后自动更新。</p>}
   {!inboxTasks.length&&<p className="inbox-note">当前没有需要处理的批改。</p>}
   {inboxTasks.map(task=>{
    const d=inboxDay(task),fresh=inboxSeen[task.id]!==task.updatedAt
    return <div className={'inbox-row'+(fresh?' is-new':'')} key={task.id}>
     <span className="inbox-row-label">{inboxLabel(task)}{fresh&&<i className="inbox-new" aria-label="有新变化"/>}</span>
     {task.lastError&&<small>{taskReason[task.lastError]??task.lastError}</small>}
     <span className="inbox-row-actions">{d!==undefined&&<button type="button" className="sp-link" onClick={()=>archive(d)}>查看 Day {d}</button>}<button type="button" className="sp-link" onClick={()=>void refreshCoach()}>刷新</button></span>
    </div>
   })}
  </div>
 </details>}
 <button className="sync" onClick={()=>void refresh()} disabled={pending||sync==='load'} title="重新读取进度与教练反馈">{sync==='ok'?<Cloud size={15}/>:<RefreshCw size={14}/>} {statuses[sync]}</button></header>
 <div className="mobile-track-bar"><TrackSwitcher active="ielts" compact/></div>
 <nav className="mobile-nav">{[...tabs,['settings','设置',SlidersHorizontal] as const].map(([id,title,I])=><button key={id} aria-current={tab===id||(id==='home'&&tab==='lesson')?'page':undefined} className={(tab===id||(id==='home'&&tab==='lesson'))?'selected':''} onClick={()=>navigate(id)}><I size={15}/>{title}</button>)}</nav>
 <main id="main">
 <FeedbackIdentificationStatus/>
 {(sync==='auth'||sync==='fail'||sync==='conflict'||error)&&<div role="status" className="alert"><CloudOff size={17}/><span>{error||(sync==='auth'?'请登录此学习空间，以保存作答。':'暂时无法读取你的云端进度。请在继续练习前重试。')}</span>{sync==='auth'?<a href="/">登录</a>:<button onClick={()=>void refresh()}>重新读取</button>}</div>}
 {coachError&&sync==='ok'&&<div className="alert"><span>反馈同步暂时失败；答案和已有评语仍保留，恢复连接后会自动重试。</span><button onClick={()=>void refreshCoach()}>重试</button></div>}
 {tab!=='lesson'&&<div className="page-intro"><div><div className="eyebrow"><span className="kicker-line"/>{titles[tab][0]}</div><h1>{titles[tab][1]}</h1><p>{titles[tab][2]}</p></div></div>}
 {tab==='home'&&<div className="dashboard"><div className="desk-main"><section className="hero"><div className="hero-top"><span className="hero-tag"><i/>{s.finished?'本课已打卡':'进行中'}</span><span>LESSON {String(s.day).padStart(2,'0')} / 62</span></div><div className="hero-copy"><div className="hero-over">{s.finished?'LESSON COMPLETE':s.day===11?'SPEAKING LAB  /  PART 3':english[stage].toUpperCase()+' LAB'}</div><h2>{s.day===11?'仪表盘上的警示灯':topic.theme}</h2><p>{s.finished?'本课记录已归档。下一课由你开启。':s.day===11?'接续你的轮胎预警经历，练习解释原因与后果。':'从当前小题继续，保留每一次独立作答。'}</p>
 <button className="hero-btn" onClick={()=>s.finished?archive(s.day):navigate('lesson')}>{s.finished?'查看本课记录':stage==='speak'?'继续口语练习':'继续当前练习'}<ArrowRight size={17}/></button></div><FieldArt/><div className="hero-rule"/><div className="hero-foot"><span><Clock3 size={14}/> {s.finished?'已确认打卡':s.day===11&&stage==='speak'?'本题约 40–60 秒':labels[stage]}</span><span><Layers3 size={14}/> Day {s.day} · {english[stage]}</span></div></section>
 {s.finished&&s.day<62&&<section className="card nextbox"><div><div className="eyebrow">NEXT LESSON</div><h3>Day {s.day+1} · {nextReady?'从口语开始':'等待新课包'}</h3><p>{nextReady?'准备好再开始，开启后才会记录新课。':'可请 ChatGPT 教练为下一课添加新材料。'}</p></div>{nextReady&&<button className="primary" onClick={()=>void start()} disabled={pending}>开始 Day {s.day+1}<ArrowRight size={16}/></button>}{!nextReady&&<a className="secondary" target="_blank" rel="noreferrer" href="https://chatgpt.com/c/6adc0a0c-e9a4-83ec-96a3-ddef0fe89edd">打开教练对话<ArrowUpRight size={15}/></a>}</section>}
 <section className="card itinerary"><div className="section-head"><div><div className="eyebrow">Session plan</div><h2>本课路线</h2></div><span className="time-tag"><Clock3 size={14}/>{cap} 分钟预算</span></div>
 <div className="route-rows">{order.map((k,i)=>{const finished=stageDone(k),active=!s.finished&&k===stage;return <button key={k} disabled={!finished&&!active} onClick={()=>active?navigate('lesson'):archive(s.day)} className={'route-row '+(active?'active ':'')+(finished?'done':'')}><span className="route-mark">{finished?<Check size={15}/>:active?<AudioLines size={16}/>:String(i+1).padStart(2,'0')}</span><span className="route-name">{labels[k]} <small>{english[k]}</small></span><span className="route-status">{active?'当前':finished?'已完成':'待进行'}</span><span className="route-time">{mins[k]} min</span>{active?<ChevronRight size={16}/>:<span className="end-dot"/>}</button>})}</div></section>
 </div><aside className="desk-aside"><WeeklySpeakingCard entry={entry}/><section className="card progress-card"><div className="section-head"><div className="eyebrow">Programme</div><Flag size={16}/></div><h2>课程进度</h2><div className="big-count">{done}<small> / 62</small></div><div className="prog-track"><div style={{width:done/62*100+'%'}}/></div><div className="metric-note"><span>已打卡课时</span><b>{(done/62*100).toFixed(1)}%</b></div><div className="goal-split"/><div className="tiny-label"><Target size={15}/> 我的目标分数</div><Goals goalMap={liveTargets}/></section>
 <section className="card focus-card"><div className="eyebrow"><span className="coral-dot"/>Coach’s note</div><h2>口语练习重点</h2><p>回答原因类问题时，先说出一个具体原因，再说明它可能带来什么后果。</p><div className="phrase">“One reason is that …”</div><button className="text-btn" onClick={()=>navigate('notes')}>打开错题手记 <ArrowUpRight size={14}/></button></section></aside></div>}
 {tab==='lesson'&&<><button className="back" onClick={()=>navigate('home')}><ArrowLeft size={16}/>今日练习</button><div className="page-intro"><div><div className="eyebrow"><span className="kicker-line"/>{dayName(s)} / {english[stage]}</div><h1>{labels[stage]}</h1><p>{s.day===11?'预警信号与判断':topic.theme}</p></div>{pill(s.finished?'已打卡':'进行中',!s.finished)}</div>
 {s.finished?<section className="card pad"><h2>本课已打卡</h2><button className="secondary" onClick={()=>archive(s.day)}>查看档案</button></section>:stage==='speak'?<Speaking account={account} key={account+"-"+s.day+"-"+refreshKey} day={s.day} entry={entry} prompt={topic.speaking} followup={s.day===11?part3:topic.followup} save={save} advance={()=>void advance()} feedback={feedback.filter(f=>f.day===s.day)}/>:stage!=='review'?<Exercise key={account+"-"+s.day+stage+"-"+refreshKey} account={account} day={s.day} stage={stage} entry={entry} completedDays={s.completed} save={save} advance={()=>void advance()}/>:<section className="card pad check-card"><div className="eyebrow">Final check-in</div><h2>给 Day {s.day} 收个尾</h2><p>回想一个下次能独立用出的表达，或一个仍需练习的问题。</p><label>一句复盘 <small>可选；保存后可把本题交给教练批改</small><textarea readOnly={pending||entry.reviewMemo!==undefined} value={entry.reviewMemo??memo} onChange={e=>setMemo(e.target.value)} placeholder="下次我想试着……"/></label>{entry.reviewMemo===undefined?<button className="secondary" disabled={pending||!memo.trim()} onClick={()=>void save({reviewMemo:memo.trim()})}>保存复盘，查看批改入口</button>:<AttemptFeedback field="reviewMemo"/>}<p className="muted">保存复盘和查看反馈不会完成本课；最终打卡由你确认。</p><label className="checkbox"><input type="checkbox" checked={check} onChange={e=>setCheck(e.target.checked)}/>我已完成本课核心练习，确认打卡 Day {s.day}。</label><button className="primary" disabled={!check||pending||unsavedMemo} onClick={()=>void finish()}>确认完成 Day {s.day}<CheckCheck size={17}/></button></section>}
 <div className="lesson-foot"><Clock3 size={14}/><span>当前模块预算 {mins[stage]} 分钟 · 本课总预算 {cap} 分钟</span><button onClick={()=>navigate('home')}>返回工作台</button></div></>}
 {tab==='history'&&<div className="archive-grid"><div className="card archive-list">{Array.from({length:s.day},(_,i)=>s.day-i).map(d=><button key={d} className={d===historyDay?'selected':''} onClick={()=>{setHistoryDay(d);setShowPacket(false)}}><span>Day {String(d).padStart(2,'0')}</span>{s.completed.includes(d)?<Check size={15}/>:<i/>}</button>)}</div><div className="card pad history-detail"><div className="eyebrow">Lesson record / {String(historyDay).padStart(2,'0')}</div><h2>{brief[historyDay]||getLesson(historyDay).theme}</h2>{pill(s.completed.includes(historyDay)?'已打卡':'进行中',!s.completed.includes(historyDay))}{historyDay<=11&&<p className="muted">基础阶段为合成示例数据，仅用于演示与回归。</p>}<div className="record-list">{(oldResults[historyDay]||[]).map(([a,b])=><div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
 {writings[historyDay]?.map((t,i)=><details key={i}><summary>{i?'写作二稿':'写作独立首稿'}<ChevronDown size={15}/></summary><p className="english-text">{t}</p></details>)}
 {historyDay===11&&<details><summary>口语记录 · 示例<ChevronDown size={15}/></summary><p>示例基础阶段口语记录：描述一个车载预警场景并给出处理步骤。原回答分三段，中间有追问。保留转录反馈，发音与流利度尚无可复核评分。</p><div className="example">The warning disappeared after the repair.</div></details>}
 <EntryHistory entry={s.entries[historyDay]||{}} day={historyDay}/>
 <UnmatchedFeedback/>
 <button className="secondary packet" onClick={()=>setShowPacket(!showPacket)}><FileText size={15}/>{showPacket?'收起批改请求':'生成教练批改请求'}</button>{showPacket&&<ReviewRequest day={historyDay} entry={s.entries[historyDay]||{}}/>}
 </div></div>}
 {tab==='notes'&&<div className="notebook"><div className="note-picks">{notes.map((n,i)=><button className={i===note?'selected':''} key={n.word} onClick={()=>{setNote(i);setReply('');setResult(null)}}><span>0{i+1}</span>{n.word}</button>)}</div><section className="card pad"><div className="eyebrow">Active recall · Day {notes[note].day}</div><h2>{notes[note].word}</h2><p className="sample-line">{notes[note].cue}</p><label>凭记忆填入一个词<input value={reply} onChange={e=>{setReply(e.target.value);setResult(null)}} placeholder="Your answer" autoComplete="off"/></label><button className="primary" disabled={!reply.trim()||pending||result!==null} onClick={async()=>{const ok=reply.trim().toLowerCase()===notes[note].key,word=notes[note].word;if(await persist(p=>({...p,practice:{...p.practice,[word]:{count:(p.practice[word]?.count||0)+1,date:dayStamp(),lastCorrect:ok}}})))setResult(ok)}}>核对并记录<ArrowRight size={16}/></button>
 {result!==null&&<div className="notice"><b>{result?'答对了。':'参考答案为 '+notes[note].key+'。'}</b><p>{notes[note].after}</p><p>{notes[note].tip}</p></div>}<details><summary>回看纠错笔记<ChevronDown size={15}/></summary><p className="before">{notes[note].before}</p><p className="example">{notes[note].after}</p><p>{notes[note].tip}</p></details>
 {s.practice[notes[note].word]&&<small className="muted">已提交 {s.practice[notes[note].word].count} 次 · 最近 {s.practice[notes[note].word].date}</small>}</section></div>}
 {tab==='pronunciation'&&<PronunciationWorkbench account={account}/>}
 {tab==='report'&&<><Reports account={account} s={s} persist={persist} pending={pending} feedback={feedback} goals={liveTargets} weeklyMinutes={weeklyMinutes}/><SpeakingProgressPanel entry={entry}/><PronunciationProfilePanel feedback={feedback} onManageRecordings={()=>navigate('history')}/></>}
 {tab==='settings'&&<><section className="card pad settings"><div className="eyebrow">Course preferences</div><h2>考试与训练安排</h2><label>考试类型<select value={s.exam} onChange={e=>{const v=e.target.value as Ledger['exam'];void persist(p=>({...p,exam:v}));if(v==='Academic'||v==='General Training')setGoalsState(g=>({...g,exam:v}))}}><option>未选择</option><option>Academic</option><option>General Training</option></select></label><p>确认后可用于安排对应的阅读整卷与 Writing Task 1。</p>
  <h3>个人 IELTS 目标设定（按账号保存）</h3>
  <div className="target-grid" style={{marginBottom:12}}>
   {([['listening','Listening'],['reading','Reading'],['writing','Writing'],['speaking','Speaking'],['overall','Overall']] as const).map(([key,label])=>(
    <label key={key} style={{display:'flex',flexDirection:'column',gap:4}}><span>{label}</span>
     <select value={goalsState[key]} onChange={e=>setGoalsState(g=>({...g,[key]:Number(e.target.value)}))}>
      {[5,5.5,6,6.5,7,7.5,8,8.5,9].map(v=><option key={v} value={v}>{v.toFixed(1)}</option>)}
     </select>
    </label>
   ))}
   <label style={{display:'flex',flexDirection:'column',gap:4}}><span>目标考试日期</span>
    <input type="date" value={goalsState.targetDate} onChange={e=>setGoalsState(g=>({...g,targetDate:e.target.value}))}/>
   </label>
  </div>
  <div className="actions" style={{marginBottom:14}}>
   <button type="button" className="primary" disabled={goalSaving} onClick={()=>void saveGoals()}>{goalSaving?'正在保存…':'保存我的 IELTS 目标'}</button>
   {goalMsg&&<small role="status">{goalMsg}</small>}
  </div>
  <div className="record-list">{[['整体目标','Overall '+goalsState.overall.toFixed(1)],['每课预算','通常 110 分钟，最高 120 分钟'],['新课第一项','口语 · 工作日 15–20 分钟，周末 25–30 分钟'],['课程日期','按北京时间记录首次分配'],['评估周期','每 7 天回顾，每 28 天合评'],['目标节点',goalsState.targetDate||'未设置'],['完成条件','核心练习已提交，并由你最终打卡']].map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}</div></section><BackupPanel account={account} onRestored={refresh}/></>}
 </main><footer className="footer"><span><Mark/>Bandroom</span><small>ENGLISH STUDIO · IELTS TRACK</small></footer></div><NavigationGuardModal/></div></FeedbackProvider>
}
