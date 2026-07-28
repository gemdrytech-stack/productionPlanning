import React,{useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BarChart3,CalendarDays,Database,Download,Plus,Search,Trash2,X,ChevronDown,ChevronUp,Sun,Moon,Pencil} from 'lucide-react';
import seed from './data.json';
import './styles.css';

const DAY=86400000;
const parse=d=>d?new Date(d+'T00:00:00'):null;
const iso=d=>d?new Date(d).toISOString().slice(0,10):'';
const fmt=d=>d?new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric'}).format(parse(d)):'—';
const duration=(a,b)=>a&&b?Math.max(1,Math.round((parse(b)-parse(a))/DAY)+1):0;
const diffDays=(a,b)=>a&&b?Math.round((parse(b)-parse(a))/DAY):0;
const uid=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
const norm=s=>(s||'').trim().toLowerCase();

function Modal({children,onClose,title}){return <div className="overlay"><div className="modal"><div className="modalHead"><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close"><X size={20}/></button></div>{children}</div></div>}
function Field({label,...p}){return <label className="field"><span>{label}</span><input {...p}/></label>}

function groupTasks(tasks=[]){
 const map=new Map();
 tasks.forEach((t,index)=>{
  const key=`${norm(t.section)}|${norm(t.activity)}`;
  if(!map.has(key))map.set(key,{key,activity:t.activity||'Unnamed activity',section:t.section||'GENERAL',planned:null,actual:null,sourceRows:[]});
  const g=map.get(key);g.sourceRows.push({...t,_index:index});
  if(norm(t.status)==='actual')g.actual={...t,_index:index};
  else if(norm(t.status)==='planned')g.planned={...t,_index:index};
  else if(!g.planned)g.planned={...t,_index:index};
 });
 return [...map.values()].map(g=>{
  const ps=g.planned?.startDate||'';const pe=g.planned?.endDate||'';
  const as=g.actual?.startDate||'';const ae=g.actual?.endDate||'';
  const delay=pe&&ae?Math.max(0,diffDays(pe,ae)):0;
  const startVariance=ps&&as?diffDays(ps,as):0;
  const state=ae?(delay>0?'Delayed':'Completed'):as?'In Execution':ps?'Planned':'Unscheduled';
  return {...g,plannedStart:ps,plannedEnd:pe,actualStart:as,actualEnd:ae,planningDays:duration(ps,pe),executionDays:duration(as,ae),delay,startVariance,state};
 });
}

function Legend(){return <div className="legend"><span><i className="lg planned"></i>Planning</span><span><i className="lg actual"></i>Execution</span><span><i className="lg delay"></i>Delay</span></div>}

function ProjectSummary({project}){
 const tasks=groupTasks(project.tasks);
 const completed=tasks.filter(t=>t.state==='Completed'||t.state==='Delayed').length;
 const delayed=tasks.filter(t=>t.delay>0).length;
 const progress=tasks.length?Math.round((completed/tasks.length)*100):0;
 const starts=tasks.map(t=>t.plannedStart||t.actualStart).filter(Boolean).sort();
 const ends=tasks.map(t=>t.actualEnd||t.plannedEnd).filter(Boolean).sort();
 return {tasks,completed,delayed,progress,start:project.startDate||starts[0]||'',end:project.deliveryDate||ends.at(-1)||''};
}

function Gantt({projects,compact=false,onEdit}){
 const [collapsed,setCollapsed]=useState({});
 const projectGroups=projects.map(project=>({project,...ProjectSummary({project})})).filter(g=>g.tasks.some(t=>t.plannedStart||t.actualStart));
 const taskRows=projectGroups.flatMap(g=>g.tasks.filter(t=>t.plannedStart||t.actualStart));
 const bounds=projectGroups.flatMap(g=>[g.start,g.end,...g.tasks.flatMap(t=>[t.plannedStart,t.plannedEnd,t.actualStart,t.actualEnd])].map(parse)).filter(Boolean);
 if(!bounds.length)return <div className="empty">No dated tasks available for the Gantt chart.</div>;
 let min=new Date(Math.min(...bounds));let max=new Date(Math.max(...bounds));
 min.setDate(min.getDate()-1);max.setDate(max.getDate()+1);
 const span=Math.max(1,Math.round((max-min)/DAY)+1),cell=Math.max(22,Math.min(38,1000/span));
 const dates=Array.from({length:span},(_,i)=>new Date(min.getTime()+i*DAY));
 const position=d=>Math.round((parse(d)-min)/DAY)*cell;
 const toggle=id=>setCollapsed(v=>({...v,[id]:!v[id]}));
 return <><div className="ganttTop"><Legend/><span>{projectGroups.length} projects · {taskRows.length} activities</span></div><div className={`ganttWrap ${compact?'compact':''}`}><div className="gantt" style={{'--cell':cell+'px'}}>
  <div className="ganttLeft head">Project / Task</div><div className="timeline head" style={{width:span*cell}}>{dates.map((d,i)=><div className="dateCell" key={i}><b>{d.getDate()}</b><small>{d.toLocaleString('en',{month:'short'})}</small></div>)}</div>
  {projectGroups.map(g=>{const isCollapsed=collapsed[g.project.id];const projectLeft=g.start?position(g.start):0;const projectWidth=g.start&&g.end?duration(g.start,g.end)*cell:cell;return <React.Fragment key={g.project.id}>
   <div className="ganttLeft projectGanttRow"><button className="collapse" onClick={()=>toggle(g.project.id)}>{isCollapsed?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button><div><strong>{g.project.name}</strong><small>WO: {g.project.workOrder||'—'} · {g.tasks.length} tasks · {g.progress}% complete</small><small className={g.delayed?'delayText':''}>{g.delayed?`${g.delayed} delayed task${g.delayed>1?'s':''}`:'No completed task delays'}</small></div></div>
   <div className="timeline row projectTimeline" style={{width:span*cell}}><div className="projectBar" style={{left:projectLeft,width:projectWidth}}><span>{g.progress}%</span><i style={{width:`${g.progress}%`}}></i></div></div>
   {!isCollapsed&&g.tasks.filter(t=>t.plannedStart||t.actualStart).map((t,i)=>{const planLeft=t.plannedStart?position(t.plannedStart):0;const planWidth=t.plannedStart&&t.plannedEnd?duration(t.plannedStart,t.plannedEnd)*cell:0;const actualLeft=t.actualStart?position(t.actualStart):0;const actualWidth=t.actualStart&&t.actualEnd?duration(t.actualStart,t.actualEnd)*cell:t.actualStart?cell:0;const delayLeft=t.plannedEnd?position(t.plannedEnd)+cell:0;const delayWidth=t.delay*cell;return <React.Fragment key={`${g.project.id}-${t.key}-${i}`}>
    <div className="ganttLeft taskGanttRow"><span className="taskTree">↳</span><div className="taskIdentity"><strong>{t.activity}</strong><small>{t.section}</small><small className={t.delay?'delayText':''}>{t.state}{t.delay?` · ${t.delay} day delay`:''}</small></div>{onEdit&&<button className="ganttEditBtn" title="Edit planned and actual dates" onClick={()=>onEdit(g.project.id,t)}><Pencil size={13}/></button>}</div>
    <div className="timeline row" style={{width:span*cell}}>
     {planWidth>0&&<button type="button" className="bar planned planBar ganttBarButton" onClick={()=>onEdit&&onEdit(g.project.id,t)} style={{left:planLeft,width:planWidth}} title={`Planning: ${fmt(t.plannedStart)} – ${fmt(t.plannedEnd)} (${t.planningDays} days)`}>{planWidth>75?'Planning':''}</button>}
     {actualWidth>0&&<button type="button" className="bar actual actualBar ganttBarButton" onClick={()=>onEdit&&onEdit(g.project.id,t)} style={{left:actualLeft,width:actualWidth}} title={`Execution: ${fmt(t.actualStart)} – ${fmt(t.actualEnd)} (${t.executionDays||'ongoing'} days)`}>{actualWidth>80?'Execution':''}</button>}
     {delayWidth>0&&<button type="button" className="bar delay delayBar ganttBarButton" onClick={()=>onEdit&&onEdit(g.project.id,t)} style={{left:delayLeft,width:delayWidth}} title={`Delay: ${t.delay} days`}>{delayWidth>55?`${t.delay}d delay`:''}</button>}
    </div>
   </React.Fragment>})}
  </React.Fragment>})}
 </div></div></>;
}

function TaskTable({project,onDelete}){
 const [expanded,setExpanded]=useState(false);
 const grouped=groupTasks(project.tasks);
 const visible=expanded?grouped:grouped.slice(0,10);
 return <div className="taskTableWrap"><table className="taskTable"><thead><tr><th>Activity</th><th>Planning Time</th><th>Execution Time</th><th>Delay</th><th>Status</th><th>Delete</th></tr></thead><tbody>
  {visible.map(g=><tr key={g.key}><td><b>{g.activity}</b><small>{g.section}</small></td><td><span>{fmt(g.plannedStart)} → {fmt(g.plannedEnd)}</span><small>{g.planningDays?`${g.planningDays} days`:'Not planned'}</small></td><td><span>{fmt(g.actualStart)} → {fmt(g.actualEnd)}</span><small>{g.actualStart?(g.actualEnd?`${g.executionDays} days`:'In progress'):'Not started'}</small></td><td><strong className={g.delay?'delayText':'onTime'}>{g.actualEnd?(g.delay?`${g.delay} days`:'On time'):'—'}</strong></td><td><span className={`statusPill ${g.state.toLowerCase().replaceAll(' ','-')}`}>{g.state}</span></td><td><div className="deleteGroup">{g.planned&&<button className="miniDelete" title="Delete planning row" onClick={()=>onDelete(project.id,g.planned.id,'planning')}><Trash2 size={14}/>Plan</button>}{g.actual&&<button className="miniDelete" title="Delete execution row" onClick={()=>onDelete(project.id,g.actual.id,'execution')}><Trash2 size={14}/>Actual</button>}</div></td></tr>)}
  {!visible.length&&<tr><td colSpan="6" className="emptyCell">No tasks added.</td></tr>}
 </tbody></table>{grouped.length>10&&<button className="expandBtn" onClick={()=>setExpanded(v=>!v)}>{expanded?<><ChevronUp size={16}/>Show less</>:<><ChevronDown size={16}/>Show all {grouped.length} activities</>}</button>}</div>;
}

function App(){
 const [projects,setProjects]=useState(()=>JSON.parse(localStorage.getItem('gemProductionPlans')||'null')||seed.projects);
 const [tab,setTab]=useState('dashboard'),[q,setQ]=useState(''),[sheet,setSheet]=useState(seed.originalSheets[0]?.name||'');
 const [showProject,setShowProject]=useState(false),[taskProject,setTaskProject]=useState(null),[editTask,setEditTask]=useState(null);
 const [theme,setTheme]=useState(()=>localStorage.getItem('gemTheme')||'dark');
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('gemTheme',theme)},[theme]);
 const save=p=>{setProjects(p);localStorage.setItem('gemProductionPlans',JSON.stringify(p))};
 const filtered=useMemo(()=>projects.filter(p=>(p.name+' '+p.workOrder+' '+p.supervisor+' '+p.sheet).toLowerCase().includes(q.toLowerCase())),[projects,q]);
 const dated=projects.filter(p=>p.deliveryDate),today=iso(new Date());
 const overdue=dated.filter(p=>p.deliveryDate<today).length;
 const groupedAll=projects.flatMap(p=>groupTasks(p.tasks));
 const totalActivities=groupedAll.length;
 const delayed=groupedAll.filter(t=>t.delay>0).length;
 const inExecution=groupedAll.filter(t=>t.state==='In Execution').length;
 const completed=groupedAll.filter(t=>t.state==='Completed'||t.state==='Delayed').length;
 const addProject=e=>{e.preventDefault();const f=new FormData(e.currentTarget);save([...projects,{id:uid(),sheet:'New Planning',name:f.get('name'),workOrder:f.get('workOrder'),quantity:f.get('quantity'),supervisor:f.get('supervisor'),startDate:f.get('startDate'),deliveryDate:f.get('deliveryDate'),notes:[],tasks:[]}]);setShowProject(false)};
 const addTask=e=>{e.preventDefault();const f=new FormData(e.currentTarget);const activity=f.get('activity'),section=f.get('section');const newRows=[];if(f.get('plannedStart')&&f.get('plannedEnd'))newRows.push({id:uid(),section,activity,startDate:f.get('plannedStart'),endDate:f.get('plannedEnd'),duration:duration(f.get('plannedStart'),f.get('plannedEnd')),status:'PLANNED'});if(f.get('actualStart'))newRows.push({id:uid(),section,activity,startDate:f.get('actualStart'),endDate:f.get('actualEnd'),duration:duration(f.get('actualStart'),f.get('actualEnd')),status:'ACTUAL'});save(projects.map(p=>p.id===taskProject?{...p,tasks:[...p.tasks,...newRows]}:p));setTaskProject(null)};
 const openTaskEditor=(projectId,task)=>setEditTask({projectId,task});
 const updateTask=e=>{e.preventDefault();const f=new FormData(e.currentTarget);const {projectId,task}=editTask;const section=f.get('section'),activity=f.get('activity'),ps=f.get('plannedStart'),pe=f.get('plannedEnd'),as=f.get('actualStart'),ae=f.get('actualEnd');save(projects.map(p=>{if(p.id!==projectId)return p;let rows=[...p.tasks];const upsert=(source,status,startDate,endDate)=>{if(source){rows=rows.map(r=>r.id===source.id?{...r,section,activity,startDate,endDate,duration:duration(startDate,endDate),status}:r)}else if(startDate){rows.push({id:uid(),section,activity,startDate,endDate,duration:duration(startDate,endDate),status})}};upsert(task.planned,'PLANNED',ps,pe);upsert(task.actual,'ACTUAL',as,ae);if(task.actual&&!as)rows=rows.filter(r=>r.id!==task.actual.id);return {...p,tasks:rows}}));setEditTask(null)};
 const removeProject=id=>window.confirm('Delete this complete project and all its tasks?')&&save(projects.filter(p=>p.id!==id));
 const removeTask=(projectId,taskId,type)=>{if(!window.confirm(`Delete this ${type} record? This action cannot be undone.`))return;save(projects.map(p=>p.id===projectId?{...p,tasks:p.tasks.filter(t=>t.id!==taskId)}:p))};
 const exportData=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(projects,null,2)],{type:'application/json'}));a.download='production-planning-backup.json';a.click()};
 const selected=seed.originalSheets.find(s=>s.name===sheet);
 const rows=useMemo(()=>{if(!selected)return[];const map={};selected.cells.forEach(([r,c,v])=>{(map[r]??=[])[c]=v});return Object.entries(map).map(([r,cells])=>({r:Number(r),cells}))},[selected]);
 const display=v=>{if(typeof v==='number'&&v>30000&&v<60000)return fmt(iso(new Date((v-25569)*DAY)));return String(v??'')};
 return <div className="app">
  <aside><div className="brand"><div className="logo">G</div><div><b>GEM Drytech</b><small>Production Planning</small></div></div><nav>{[['dashboard',BarChart3,'Dashboard'],['gantt',CalendarDays,'Gantt Chart'],['projects',Database,'Task Planning'],['original',Database,'Original Workbook']].map(([id,I,l])=><button className={tab===id?'active':''} onClick={()=>setTab(id)} key={id}><I size={18}/>{l}</button>)}</nav><div className="tagline">Dried & Tested<br/><span>Proven, not Assumed.</span></div></aside>
  <main><header><div><h1>{tab==='dashboard'?'Production Planning Dashboard':tab==='gantt'?'Planning vs Execution Gantt':tab==='projects'?'Task Planning Register':'Original Workbook Data'}</h1><p>Planning, actual execution and delay shown separately</p></div><div className="actions"><button className="themeToggle" onClick={()=>setTheme(theme==='dark'?'light':'dark')} title={`Switch to ${theme==='dark'?'light':'dark'} theme`}>{theme==='dark'?<Sun size={17}/>:<Moon size={17}/>}<span>{theme==='dark'?'Light':'Dark'}</span></button><button className="secondary" onClick={exportData}><Download size={17}/>Backup</button><button onClick={()=>setShowProject(true)}><Plus size={17}/>Add Planning</button></div></header>
  {tab==='dashboard'&&<><section className="kpis"><div><span>Total Projects</span><b>{projects.length}</b></div><div><span>Activities</span><b>{totalActivities}</b></div><div><span>In Execution</span><b>{inExecution}</b></div><div><span>Completed</span><b>{completed}</b></div><div><span>Delayed Activities</span><b className="delayText">{delayed}</b></div><div><span>Past Delivery Date</span><b>{overdue}</b></div></section><section className="portfolioGrid">{projects.slice(0,6).map(p=>{const s=ProjectSummary({project:p});return <article className="portfolioCard" key={p.id}><div className="portfolioTop"><div><small>{p.workOrder||p.sheet}</small><h3>{p.name}</h3></div><span className={s.delayed?'riskBadge':'healthyBadge'}>{s.delayed?`${s.delayed} delayed`:'On track'}</span></div><div className="progressMeta"><span>{s.completed}/{s.tasks.length} tasks completed</span><b>{s.progress}%</b></div><div className="progressTrack"><i style={{width:`${s.progress}%`}}></i></div><div className="portfolioFoot"><span>Start <b>{fmt(s.start)}</b></span><span>Delivery <b>{fmt(s.end)}</b></span></div></article>})}</section><section className="panel"><div className="panelHead"><div><h2>Project-wise Gantt Overview</h2><p>Expand each project to review its task schedule</p></div><button className="link" onClick={()=>setTab('gantt')}>Open full chart</button></div><Gantt projects={projects.slice(0,8)} compact onEdit={openTaskEditor}/></section></>}
  {tab==='gantt'&&<section className="panel"><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Filter projects..." value={q} onChange={e=>setQ(e.target.value)}/></div><span>{filtered.length} projects</span></div><Gantt projects={filtered} onEdit={openTaskEditor}/></section>}
  {tab==='projects'&&<section className="panel"><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Search project, work order, supervisor..." value={q} onChange={e=>setQ(e.target.value)}/></div><div className="tableLegend"><Legend/><span>{filtered.length} projects</span></div></div><div className="projectRows">{filtered.map(p=><article className="projectWide" key={p.id}><div className="projectHeader"><div><small>{p.sheet}</small><h3>{p.name}</h3><p>WO: {p.workOrder||'—'} · Supervisor: {p.supervisor||'—'} · Delivery: {fmt(p.deliveryDate)}</p></div><div className="projectActions"><button className="link" onClick={()=>setTaskProject(p.id)}><Plus size={16}/>Add activity</button><button className="icon danger" title="Delete project" onClick={()=>removeProject(p.id)}><Trash2 size={18}/></button></div></div><TaskTable project={p} onDelete={removeTask}/></article>)}</div></section>}
  {tab==='original'&&<section className="panel"><div className="toolbar"><select value={sheet} onChange={e=>setSheet(e.target.value)}>{seed.originalSheets.map(s=><option key={s.name}>{s.name}</option>)}</select><span>{selected?.rows} rows × {selected?.cols} columns · non-empty cells preserved</span></div><div className="rawTable"><table><tbody>{rows.map(({r,cells})=><tr key={r}><th>{r+1}</th>{Array.from({length:Math.min(selected.cols,30)},(_,c)=><td key={c}>{display(cells[c])}</td>)}</tr>)}</tbody></table></div><p className="note">The original workbook remains unchanged and fully available in this view.</p></section>}
  </main>
  {showProject&&<Modal title="Add Upcoming Production Plan" onClose={()=>setShowProject(false)}><form onSubmit={addProject} className="form"><Field required label="Project / Item Name" name="name"/><Field label="Work Order No." name="workOrder"/><Field label="Quantity" name="quantity"/><Field label="Supervisor" name="supervisor"/><Field required type="date" label="Project Start Date" name="startDate"/><Field required type="date" label="Delivery Date" name="deliveryDate"/><button type="submit">Save Planning</button></form></Modal>}
  {taskProject&&<Modal title="Add Activity: Planning and Execution" onClose={()=>setTaskProject(null)}><form onSubmit={addTask} className="form"><Field required label="Activity Name" name="activity"/><Field label="Department / Section" name="section" defaultValue="PRODUCTION"/><div className="formSection"><h3>Planning Time</h3><p>Approved target schedule</p></div><Field required type="date" label="Planned Start" name="plannedStart"/><Field required type="date" label="Planned Finish" name="plannedEnd"/><div className="formSection"><h3>Execution Time</h3><p>Actual shop-floor dates; finish may be added later</p></div><Field type="date" label="Actual Start" name="actualStart"/><Field type="date" label="Actual Finish" name="actualEnd"/><div className="calculationNote">Delay is calculated automatically as: <b>Actual Finish − Planned Finish</b>. Negative values are treated as on time.</div><button type="submit">Add Activity</button></form></Modal>}
  {editTask&&<Modal title="Edit Gantt Activity" onClose={()=>setEditTask(null)}><form onSubmit={updateTask} className="form"><Field required label="Activity Name" name="activity" defaultValue={editTask.task.activity}/><Field label="Department / Section" name="section" defaultValue={editTask.task.section}/><div className="formSection"><h3>Planning Time</h3><p>Update the approved target schedule</p></div><Field required type="date" label="Planned Start" name="plannedStart" defaultValue={editTask.task.plannedStart}/><Field required type="date" label="Planned Finish" name="plannedEnd" defaultValue={editTask.task.plannedEnd}/><div className="formSection"><h3>Execution Time</h3><p>Update actual dates; clear Actual Start to remove execution</p></div><Field type="date" label="Actual Start" name="actualStart" defaultValue={editTask.task.actualStart}/><Field type="date" label="Actual Finish" name="actualEnd" defaultValue={editTask.task.actualEnd}/><div className="calculationNote">The Gantt chart, duration, status and delay recalculate automatically after saving.</div><button type="submit">Save Gantt Changes</button></form></Modal>}
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
