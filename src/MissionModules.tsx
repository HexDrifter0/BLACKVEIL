import { useEffect, useMemo, useState } from 'react'
import { Activity, BookOpen, CheckCircle2, Database, FlaskConical, Globe, Lock, Plus, RefreshCw, Shield, ShieldCheck, Terminal, Wifi, XCircle } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import PlatformCore from './PlatformCore'
import { getSupabaseClient } from './lib/supabase'
import { getPublicRdapUrl } from './lib/indicator'
import { fetchPublicJson, formatPublicLookupError } from './lib/public-lookups'
import { runAuditedMutation, type AuditPhase } from './lib/audited-mutation'

type Props = { section:string; user:User|null }
type IOC = { id:string; value:string; type:string; addedAt:string; enrichment?:string; storage?:'cloud'|'local' }
const KEY='blackveil.threat-iocs.v1'
const ipRe=/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g
const hashRe=/\b(?:[a-f0-9]{32}|[a-f0-9]{40}|[a-f0-9]{64}|[a-f0-9]{128})\b/gi
const urlRe=/https?:\/\/[^\s"'<>]+/gi
const domainRe=/\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|io|dev|info|co|es|uk|de|ru|cn|app|cloud|xyz)\b/gi
function classify(v:string){if(/^https?:\/\//i.test(v))return 'URL';if(ipRe.test(v)){ipRe.lastIndex=0;return 'IPv4'}ipRe.lastIndex=0;if(hashRe.test(v)){hashRe.lastIndex=0;return 'HASH'}hashRe.lastIndex=0;if(domainRe.test(v)){domainRe.lastIndex=0;return 'DOMAIN'}domainRe.lastIndex=0;return 'UNKNOWN'}
function extract(v:string){const all=[...(v.match(ipRe)||[]),...(v.match(urlRe)||[]),...(v.match(hashRe)||[]),...(v.match(domainRe)||[])];return [...new Set(all.map(x=>x.replace(/[),.;]+$/,'')))].filter(Boolean)}
export default function MissionModules({section,user}:Props){if(['Asset inventory','Case management','Reports'].includes(section))return <PlatformCore section={section}/>;if(section==='Threat intelligence')return <ThreatIntel user={user}/>;if(section==='Laboratories')return <Labs/>;if(section==='Devices')return <Devices/>;return <Settings user={user}/>}

function ThreatIntel({user}:{user:User|null}){
 const supabase=getSupabaseClient()
 const [raw,setRaw]=useState(''),[items,setItems]=useState<IOC[]>(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]') as IOC[]}catch{return []}})
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[details,setDetails]=useState('')
 const found=useMemo(()=>extract(raw),[raw])
 useEffect(()=>{let alive=true;const load=async()=>{
  if(!supabase||!user){
   try{
    const local=JSON.parse(localStorage.getItem(KEY)||'[]') as IOC[]
    if(alive)setItems(Array.isArray(local)?local.filter(x=>x&&x.storage!=='cloud') : [])
   }catch{if(alive)setItems([])}
   return
  }
  setItems(current=>current.filter(item=>item.storage!=='cloud'))
  const {data,error}=await supabase.from('threat_indicators').select('id,value,indicator_type,enrichment,created_at').order('created_at',{ascending:false})
  if(!alive)return
  if(error){setNotice('Cloud IOC load failed: '+error.message);return}
  const cloud=(data||[]).map(x=>({id:x.id,value:x.value,type:x.indicator_type,addedAt:x.created_at,enrichment:x.enrichment?JSON.stringify(x.enrichment,null,2):undefined,storage:'cloud' as const}))
  setItems(cloud)
 };void load();return()=>{alive=false}},[supabase,user?.id])
 const persist=(next:IOC[])=>{setItems(next);try{localStorage.setItem(KEY,JSON.stringify(next.filter(x=>x.storage!=='cloud')))}catch{setNotice('Local storage unavailable.')}}
 const runCloudMutation=async <T,>(action:'ingest'|'enrich'|'delete'|'delete_all',metadata:Record<string,string|number>,mutate:()=>Promise<T>)=>{
  const client=supabase
  const actor=user
  if(!client||!actor)throw new Error('cloud_session_required')
  const eventTypes={
   ingest:{requested:'threat_indicators.ingest_requested',completed:'threat_indicators.ingested',failed:'threat_indicators.ingest_failed'},
   enrich:{requested:'threat_indicators.enrich_requested',completed:'threat_indicators.enriched',failed:'threat_indicators.enrich_failed'},
   delete:{requested:'threat_indicators.delete_requested',completed:'threat_indicators.deleted',failed:'threat_indicators.delete_failed'},
   delete_all:{requested:'threat_indicators.delete_all_requested',completed:'threat_indicators.deleted_all',failed:'threat_indicators.delete_all_failed'}
  } as const
  return await runAuditedMutation({
   writeAudit:async(phase:AuditPhase)=>await client.from('audit_events').insert({
    user_id:actor.id,
    event_type:eventTypes[action][phase],
    resource_type:'threat_indicators',
    metadata
   }),
   mutate
  })
 }
 const add=async()=>{
  const candidates=found.filter(v=>!items.some(x=>x.value===v))
  if(!candidates.length){setNotice('No new indicators. Duplicates ignored.');return}
  if(busy)return
  setBusy(true)
  try{
   if(supabase&&user){
    const rows=candidates.map(value=>({user_id:user.id,value,indicator_type:classify(value)}))
    const {value:data,completionAudited}=await runCloudMutation('ingest',{count:candidates.length},async()=>{
     const {data,error}=await supabase.from('threat_indicators').insert(rows).select('id,value,indicator_type,created_at')
     if(error)throw error
     return data||[]
    })
    const cloud=data.map(x=>({id:x.id,value:x.value,type:x.indicator_type,addedAt:x.created_at,storage:'cloud' as const}))
    setItems(current=>[...cloud,...current])
    setNotice(completionAudited
     ? cloud.length+' indicator(s) synced to BLACKVEIL Cloud and audited.'
     : cloud.length+' indicator(s) saved, but the completion audit could not be recorded. The request event remains available.')
   }else{
    const next=candidates.map(value=>({id:crypto.randomUUID(),value,type:classify(value),addedAt:new Date().toISOString(),storage:'local' as const}))
    persist([...next,...items])
    setNotice(next.length+' indicator(s) saved locally. Sign in to sync across devices.')
   }
  }catch(e){
   setNotice(e instanceof Error&&e.message==='audit_start_failed'
    ? 'Cloud ingestion stopped because the request audit could not be saved. No indicators were added.'
    : 'Cloud ingestion failed: '+(e instanceof Error?e.message:'unknown error'))
  }finally{setBusy(false)}
 }
 const enrich=async(item:IOC)=>{
  if(busy)return
  setBusy(true)
  setDetails('Validating indicator before public RDAP…')
  try{
   const endpoint=getPublicRdapUrl(item.value)
   if(!endpoint){
    setDetails('No external RDAP request was made. Only public IPv4 addresses and public domains are supported; private, local, reserved and special-use indicators are blocked.')
    return
   }
   setDetails('Querying public RDAP…')
   const d=await fetchPublicJson<any>(endpoint,{headers:{Accept:'application/rdap+json, application/json'}})
   const lines=['Object: '+(d.name||d.handle||item.value),'Handle: '+(d.handle||'not supplied'),'Country: '+(d.country||'not supplied'),'Network: '+(d.startAddress||'not supplied')+' – '+(d.endAddress||'not supplied'),'Type: '+(d.type||'not supplied'),'Status: '+((d.status||[]).join(', ')||'not supplied')]
   const summary=lines.join('\n')
   let completionAudited=true
   if(item.storage==='cloud'){
    const client=supabase
    const actor=user
    if(!client||!actor){
     setDetails('Sign in again before saving RDAP enrichment to this cloud indicator.')
     return
    }
    const result=await runCloudMutation('enrich',{indicator_id:item.id,source:'rdap'},async()=>{
     const {error}=await client.from('threat_indicators').update({enrichment:{summary:lines}}).eq('id',item.id).eq('user_id',actor.id)
     if(error)throw error
     return true
    })
    completionAudited=result.completionAudited
   }
   persist(items.map(x=>x.id===item.id?{...x,enrichment:summary}:x))
   setDetails(completionAudited?summary:summary+'\n\nWarning: enrichment was saved, but its completion audit event could not be recorded.')
  }catch(e){setDetails('Enrichment failed: '+(e instanceof Error&&e.message==='audit_start_failed'?'The cloud audit event could not be saved; no cloud enrichment was updated.':formatPublicLookupError(e)))}
  finally{setBusy(false)}
 }
 return <div className="platform-module"><div className="page-heading compact-heading"><div><div className="eyebrow">INTELLIGENCE / IOC WORKSPACE</div><h1>Threat intelligence<span className="heading-dot">.</span></h1><p>Extract, normalize, triage and enrich indicators with traceable public data.</p></div><span className="date-chip"><Activity size={14}/> {items.length} INDICATORS</span></div><div className="ops-grid intel-layout"><section className="panel ops-form"><div className="panel-heading"><div><div className="eyebrow">01 / INGESTION</div><h3>IOC extractor</h3></div><Shield size={18}/></div><textarea className="module-textarea" rows={9} value={raw} onChange={e=>setRaw(e.target.value)} placeholder="Paste threat notes, logs, URLs, IPs, domains or hashes…"/><div className="intel-preview"><b>{found.length} indicators detected</b>{found.slice(0,8).map(v=><span key={v}>{classify(v)} · {v}</span>)}</div><button className="primary-btn run-btn" onClick={add} disabled={busy||found.length===0}><Plus size={15}/> {busy?'Saving…':'Add indicators'}</button>{notice&&<p className="ops-notice">{notice}</p>}<p className="privacy-note"><Lock size={13}/> Extraction is local. Cloud ingestion is audited; RDAP is a public lookup only when requested.</p></section><section className="panel ops-list"><div className="panel-heading"><div><div className="eyebrow">02 / CASE MATERIAL</div><h3>Indicator register</h3></div><button className="text-link" disabled={busy} onClick={async()=>{
 if(busy)return
 const hasCloudItems=items.some(item=>item.storage==='cloud')
 const client=supabase
 const actor=user
 if(hasCloudItems&&(!client||!actor)){
  setNotice('Sign in again to clear cloud indicators. No cloud records were removed.')
  return
 }
 if(client&&actor){
  setBusy(true)
  try{
   const result=await runCloudMutation('delete_all',{scope:'current_user'},async()=>{
    const {error}=await client.from('threat_indicators').delete().eq('user_id',actor.id)
    if(error)throw error
    return true
   })
   persist([])
   setDetails('')
   setNotice(result.completionAudited?'All cloud indicators cleared and audited.':'All cloud indicators cleared, but the completion audit failed. The request event remains available.')
  }catch(e){
   setNotice(e instanceof Error&&e.message==='audit_start_failed'
    ? 'Clear all stopped because the request audit could not be saved. No indicators were deleted.'
    : 'Cloud deletion failed: '+(e instanceof Error?e.message:'unknown error'))
  }finally{setBusy(false)}
 }else{
  persist([])
  setDetails('')
  setNotice('Local indicators cleared.')
 }
}}>Clear all <XCircle size={14}/></button></div>{items.length===0?<div className="empty-activity"><div className="empty-icon"><Database size={20}/></div><b>No indicators yet</b><span>Paste a sample and extract IOCs to begin.</span></div>:<div className="ioc-list">{items.map(item=><article key={item.id} className="ioc-row"><div><span className="ioc-type">{item.type}</span><b>{item.value}</b>{item.enrichment&&<small>RDAP enriched</small>}</div><div className="ioc-actions"><button className="text-link" onClick={()=>void enrich(item)} disabled={busy}>{busy?<RefreshCw className="spin-icon" size={13}/>:<Globe size={13}/>} RDAP</button><button className="danger-icon" aria-label={'Delete '+item.type+' indicator'} disabled={busy} onClick={async()=>{
 if(busy)return
 if(item.storage==='cloud'){
  const client=supabase
  const actor=user
  if(!client||!actor){
   setNotice('Sign in again to delete this cloud indicator. It has not been removed.')
   return
  }
  setBusy(true)
  try{
   const result=await runCloudMutation('delete',{indicator_id:item.id},async()=>{
    const {error}=await client.from('threat_indicators').delete().eq('id',item.id).eq('user_id',actor.id)
    if(error)throw error
    return true
   })
   persist(items.filter(x=>x.id!==item.id))
   setNotice(result.completionAudited?'Indicator deleted and audited.':'Indicator deleted, but the completion audit failed. The request event remains available.')
  }catch(e){
   setNotice(e instanceof Error&&e.message==='audit_start_failed'
    ? 'Deletion stopped because the request audit could not be saved. The indicator was not deleted.'
    : 'Indicator deletion failed: '+(e instanceof Error?e.message:'unknown error'))
  }finally{setBusy(false)}
 }else{
  persist(items.filter(x=>x.id!==item.id))
 }
}}><XCircle size={14}/></button></div></article>)}</div>}{details&&<pre className="intel-details">{details}</pre>}</section></div><div className="module-footnote">RDAP provides registration and allocation context, not a maliciousness verdict. VirusTotal, AbuseIPDB and commercial feeds require separately configured API credentials.</div></div>
}

const labData=[
 {id:'headers',title:'HTTP security headers',level:'FOUNDATION',brief:'Review a sample response and identify missing defensive headers.',prompt:'HTTP/1.1 200 OK\nServer: nginx\nContent-Type: text/html; charset=utf-8\nX-Powered-By: Express',hint:'Consider CSP, HSTS, MIME sniffing and referrer leakage.',keys:['content-security-policy','strict-transport-security','x-content-type-options','referrer-policy']},
 {id:'sql',title:'SQL injection prevention',level:'INTERMEDIATE',brief:'Choose a safe way to query a user record from untrusted input.',prompt:'Input: 1 OR 1=1\nGoal: fetch one user by ID without allowing input to change SQL structure.',hint:'Separate SQL structure from user-controlled values.',keys:['parameterized','prepared statement','bound parameter']},
 {id:'url',title:'URL trust boundary',level:'INTERMEDIATE',brief:'Inspect a redirect URL and identify the unsafe destination.',prompt:'https://login.example.test/continue?next=https://attacker.invalid/collect',hint:'The redirect destination is supplied through a query parameter.',keys:['open redirect','untrusted redirect','attacker.invalid']},
 {id:'linux',title:'Linux permissions',level:'FOUNDATION',brief:'Interpret the permission string and identify who can write.',prompt:'-rwxr-xr-- 1 root analysts 2048 audit.sh',hint:'Read the three permission triplets: owner, group, others.',keys:['owner','root','group','no write']}
]
function Labs(){
 const [active,setActive]=useState('headers'),[answer,setAnswer]=useState(''),[feedback,setFeedback]=useState('')
 const [passed,setPassed]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('blackveil.labs.passed')||'[]') as string[]}catch{return []}})
 const lab=labData.find(x=>x.id===active)!
 const check=()=>{const ok=lab.keys.some(k=>answer.toLowerCase().includes(k));setFeedback(ok?'Checkpoint passed. Your answer contains a required security concept.':'Not quite. Re-read the hint and explain the key security control.');if(ok&&!passed.includes(lab.id)){const next=[...passed,lab.id];setPassed(next);localStorage.setItem('blackveil.labs.passed',JSON.stringify(next))}}
 return <div className="platform-module"><div className="page-heading compact-heading"><div><div className="eyebrow">CONTROLLED TRAINING / BROWSER LABS</div><h1>Laboratories<span className="heading-dot">.</span></h1><p>Guided exercises with objectives, checkpoints and persistent local progress.</p></div><span className="date-chip"><FlaskConical size={14}/> {passed.length}/{labData.length} PASSED</span></div><div className="lab-layout"><aside className="panel lab-list"><div className="eyebrow">EXERCISE CATALOGUE</div>{labData.map((x,i)=><button key={x.id} className={'lab-choice '+(active===x.id?'selected':'')} onClick={()=>{setActive(x.id);setAnswer('');setFeedback('')}}><span>0{i+1}</span><div><b>{x.title}</b><small>{x.level}</small></div>{passed.includes(x.id)?<CheckCircle2 size={16}/>:null}</button>)}</aside><section className="panel lab-workspace"><div className="eyebrow">LAB / {lab.level}</div><h2>{lab.title}</h2><p>{lab.brief}</p><div className="lab-task"><b>SCENARIO</b><pre>{lab.prompt}</pre></div><label className="field-label">YOUR ANALYSIS / ANSWER</label><textarea className="module-textarea" rows={5} value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Explain the vulnerability, risk or defensive control…"/><p className="privacy-note"><BookOpen size={13}/>{lab.hint}</p><button className="primary-btn run-btn" onClick={check} disabled={!answer.trim()}>Submit checkpoint <CheckCircle2 size={15}/></button>{feedback&&<div className={feedback.startsWith('Checkpoint')?'lab-feedback success':'lab-feedback'}>{feedback}</div>}</section></div><section className="panel lab-kit-panel"><div className="panel-heading"><div><div className="eyebrow">04 / LOCAL CYBER RANGE</div><h3>Real tools. Isolated targets.</h3></div><Shield size={18}/></div><p>BLACKVEIL now includes a Docker-based range with intentionally vulnerable OWASP applications and a separate analysis container. The targets bind to localhost only and share an isolated internal Docker network.</p><div className="lab-kit-grid"><article><span>01 / TARGET</span><b>OWASP Juice Shop</b><code>http://localhost:3000</code></article><article><span>02 / TARGET</span><b>OWASP WebGoat</b><code>http://localhost:8080/WebGoat</code></article><article><span>03 / TOOLBOX</span><b>Kali Linux container</b><code>Nmap · Nikto · SQLmap · curl</code></article><article><span>04 / WEB AUDIT</span><b>OWASP ZAP baseline</b><code>Passive web assessment</code></article></div><div className="lab-kit-command"><span>START THE LOCAL RANGE · FROM THE REPOSITORY ROOT</span><code>docker compose -f labs/docker-compose.yml up -d juice-shop webgoat</code></div><div className="lab-kit-actions"><a className="primary-btn" href="https://github.com/HexDrifter0/BLACKVEIL/tree/main/labs" target="_blank" rel="noreferrer">Open lab kit <BookOpen size={15}/></a><span>Requires Docker Desktop / Docker Engine + Compose</span></div><p className="privacy-note"><Lock size={13}/> Local-only targets · no public scanning · no remote device access. Read the lab safety rules before starting.</p></section><div className="module-footnote">The browser exercises above are educational checkpoints. The Docker range provides hands-on tools and vulnerable targets on your own machine; it does not expose them to the Internet.</div></div>
}

function Devices(){return <div className="platform-module"><div className="page-heading compact-heading"><div><div className="eyebrow">ENDPOINT MANAGEMENT / AGENT PAIRING</div><h1>Devices<span className="heading-dot">.</span></h1><p>Manage explicitly enrolled endpoints for approved security work.</p></div><span className="date-chip"><Wifi size={14}/> 0 AGENTS CONNECTED</span></div><div className="device-status-panel"><div className="device-symbol"><Terminal size={28}/></div><div><div className="eyebrow">AGENT CONTROL PLANE</div><h2>No endpoint agent is connected</h2><p>This static browser deployment cannot inspect local interfaces, capture packets, execute shell commands or reach another computer by itself.</p></div></div><div className="device-grid"><article className="panel"><div className="eyebrow">01 / LINUX RUNTIME</div><h3>Linux agent</h3><p>Consent-based service, signed enrollment, short-lived credentials, outbound TLS and an auditable task queue.</p><span className="planned-tag">AGENT BUILD REQUIRED</span></article><article className="panel"><div className="eyebrow">02 / WINDOWS RUNTIME</div><h3>Windows agent</h3><p>Windows service with user-approved enrollment, least-privilege execution, signed updates and per-operation authorization.</p><span className="planned-tag">AGENT BUILD REQUIRED</span></article><article className="panel"><div className="eyebrow">03 / SECURITY CONTROLS</div><h3>Pairing requirements</h3><ul><li>One-time enrollment code with expiry</li><li>Mutual device identity and revocation</li><li>Explicit scope and task approval</li><li>Auditable events</li><li>No stealth or unauthorized lateral movement</li></ul></article></div><div className="module-footnote">No fake device records or pairing codes are shown. Real pairing requires a deployed agent and authenticated backend.</div></div>}

function Settings({user}:{user:User|null}){const supabase=getSupabaseClient();return <div className="platform-module"><div className="page-heading compact-heading"><div><div className="eyebrow">PREFERENCES / SYSTEM CONFIGURATION</div><h1>Settings<span className="heading-dot">.</span></h1><p>Runtime configuration and account connectivity.</p></div><span className="date-chip"><ShieldCheck size={14}/> SYSTEM</span></div><div className="settings-grid"><section className="panel"><div className="eyebrow">AUTHENTICATION</div><h3>Identity provider</h3><div className="security-detail"><span>SUPABASE CLIENT</span><b>{supabase?'CONFIGURED':'NOT CONFIGURED'}</b></div><div className="security-detail"><span>ACTIVE ACCOUNT</span><b>{user?.email||'GUEST / NOT SIGNED IN'}</b></div><div className="security-detail"><span>SESSION PERSISTENCE</span><b>{supabase?'SUPABASE AUTH SESSION':'LOCAL BROWSER ONLY'}</b></div></section><section className="panel"><div className="eyebrow">EXECUTION BOUNDARIES</div><h3>Runtime capabilities</h3><div className="security-detail"><span>BROWSER UTILITIES</span><b>AVAILABLE</b></div><div className="security-detail"><span>REMOTE AGENT</span><b>NOT DEPLOYED</b></div><div className="security-detail"><span>THREAT FEED API KEYS</span><b>NOT CONFIGURED</b></div><div className="security-detail"><span>ISOLATED CONTAINER LABS</span><b>NOT CONNECTED</b></div></section></div></div>}
