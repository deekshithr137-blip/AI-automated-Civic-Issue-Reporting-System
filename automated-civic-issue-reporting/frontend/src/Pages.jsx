import React,{useEffect,useState}from'react';import{Link,useNavigate}from'react-router-dom';import{Bar,Line}from'react-chartjs-2';import{Chart as ChartJS,CategoryScale,LinearScale,BarElement,PointElement,LineElement,Tooltip,Legend}from'chart.js';import{MapContainer,TileLayer,Marker,Popup}from'react-leaflet';import api,{uploadBase}from'./api';import{useAuth}from'./App';ChartJS.register(CategoryScale,LinearScale,BarElement,PointElement,LineElement,Tooltip,Legend);
import{Bot,Send,X,MapPin as MapIcon,BarChart3,FilePlus,Search,CheckCircle2}from'lucide-react';
const cats=['Pothole','Garbage','Water Leakage','Drainage Problem','Streetlight Problem'],states=['Submitted','Verified','Assigned','In Progress','Resolved','Rejected'];
function Head({title,sub}){return <div className="mb-6"><h1 className="text-3xl font-bold">{title}</h1><p className="muted mt-1">{sub}</p></div>}
function Field({label,...props}){return <label className="block mb-4"><span className="block text-sm font-semibold mb-2">{label}</span><input className="field" {...props}/></label>}
export function AIAssistant(){const nav=useNavigate();const[open,setOpen]=useState(false);const[input,setInput]=useState('');const[messages,setMessages]=useState([{from:'bot',text:'Hi! I can help you report an issue, find your complaints, understand status updates, or open analytics.'}]);async function send(text){const value=(text||input).trim();if(!value)return;setMessages(m=>[...m,{from:'user',text:value}]);setInput('');const lower=value.toLowerCase();let reply='I can help with reporting, complaint status, issue maps, and analytics. Choose one of the quick actions below.';if(lower.includes('report')||lower.includes('pothole')||lower.includes('garbage'))reply='To report an issue, add a clear photo and location. You can use the Report issue page and let the CNN assist with category selection.';else if(lower.includes('status')||lower.includes('track')||lower.includes('complaint')){try{const r=await api.get('/complaints');const resolved=r.data.filter(x=>x.status==='Resolved').length;reply=`You currently have ${r.data.length} complaint${r.data.length===1?'':'s'}: ${resolved} resolved. Open My complaints to view or search each status.`}catch{reply='Please sign in to view your complaint status.'}}else if(lower.includes('map')||lower.includes('location'))reply='The issue map shows reports that include valid GPS coordinates. It can help you understand nearby civic issues.';else if(lower.includes('analytics')||lower.includes('summary')){try{const r=await api.get('/analytics');reply=`City summary: ${r.data.totals.total||0} total reports, ${r.data.totals.resolved||0} resolved, and ${r.data.totals.pending||0} pending.`}catch{reply='Sign in to view live analytics.'}}setMessages(m=>[...m,{from:'bot',text:reply}])}return <><button className="ai-launcher" onClick={()=>setOpen(v=>!v)} aria-label="Open Civic AI assistant"><Bot size={18}/><span>Civic AI</span></button>{open&&<div className="ai-panel"><div className="ai-header"><div className="flex items-center gap-3"><span className="ai-avatar"><Bot size={19}/></span><div><b className="block">Civic AI Assistant</b><small>Online · page-aware help</small></div></div><button className="ai-close" onClick={()=>setOpen(false)}><X size={18}/></button></div><div className="ai-messages">{messages.map((m,i)=><div key={i} className={'ai-message '+m.from}>{m.text}</div>)}</div><div className="ai-actions"><button onClick={()=>send('How do I track my complaint status?')}><Search size={14}/> Track status</button><button onClick={()=>nav('/report')}><FilePlus size={14}/> Report issue</button><button onClick={()=>nav('/map')}><MapIcon size={14}/> Open map</button><button onClick={()=>nav('/analytics')}><BarChart3 size={14}/> Analytics</button></div><form className="ai-input" onSubmit={e=>{e.preventDefault();send()}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about civic services..." aria-label="Message Civic AI"/><button type="submit" aria-label="Send message"><Send size={17}/></button></form></div>}</>}
export function Landing(){return <div className="min-h-screen overflow-hidden bg-white"><nav className="landing-nav"><Link className="flex items-center gap-3 no-underline text-slate-900" to="/"><span className="brand-mark">⌂</span><b className="text-xl">CivicPulse</b></Link><div className="flex items-center gap-3"><Link className="text-slate-600 no-underline font-semibold" to="/login">Login</Link><Link className="btn" to="/register">Get started</Link></div></nav><section className="hero"><div className="hero-copy"><div className="eyebrow">● SMARTER CIVIC SERVICES</div><h1>Report issues.<br/><span>Improve your city.</span></h1><p>AI-assisted civic issue reporting, precise location intelligence, and transparent resolution tracking in one professional platform.</p><div className="hero-actions"><Link to="/register" className="btn">Report an issue →</Link><Link to="/login" className="btn secondary-btn">Explore workspace</Link></div></div><div className="city-stage" aria-label="3D city service illustration"><div className="city-grid"></div><div className="tower"></div><div className="orbit-card one"><div className="flex items-center gap-3"><span className="orbit-dot">✓</span><div><b className="block text-sm">Verified</b><small className="muted">Issue reported</small></div></div></div><div className="orbit-card two"><div className="flex items-center gap-3"><span className="orbit-dot">↗</span><div><b className="block text-sm">In progress</b><small className="muted">Team assigned</small></div></div></div></div></section><section className="feature-strip">{[['01','Upload a photo','Share a civic problem and its exact location.'],['02','AI classification','Smart CNN assistance identifies the issue category.'],['03','Track resolution','Follow every status update from report to resolution.']].map(x=><div className="card" key={x[0]}><div className="feature-number">{x[0]}</div><h3 className="font-bold mt-4 text-lg">{x[1]}</h3><p className="muted mt-2 text-sm leading-6">{x[2]}</p></div>)}</section><footer className="bg-slate-950 text-slate-300 py-8 text-center text-sm">CivicPulse · Academic mini-project demonstration · Not an official government service</footer></div>}
export function Login(){const{setUser}=useAuth(),nav=useNavigate(),[email,E]=useState(''),[password,P]=useState(''),[err,S]=useState('');async function go(e){e.preventDefault();try{let r=await api.post('/auth/login',{email,password});localStorage.setItem('token',r.data.access_token);setUser(r.data.user);nav(r.data.user.role==='admin'?'/admin':'/dashboard')}catch(x){S(x.response?.data?.error||'Login failed')}}return <div className="max-w-md mx-auto mt-20 card"><Head title="Sign in" sub="Access your CivicPulse account"/><form onSubmit={go}><Field label="Email" type="email" value={email} onChange={e=>E(e.target.value)} required/><Field label="Password" type="password" value={password} onChange={e=>P(e.target.value)} required/>{err&&<p className="text-red-600 mb-3">{err}</p>}<button className="btn w-full">Login</button></form><p className="mt-4 text-sm">New user? <Link className="text-blue-600" to="/register">Register</Link></p></div>}
export function Register(){const nav=useNavigate(),[f,F]=useState({full_name:'',email:'',mobile:'',password:''}),[err,S]=useState('');async function go(e){e.preventDefault();try{await api.post('/auth/register',f);nav('/login')}catch(x){S(x.response?.data?.error||'Registration failed')}}return <div className="max-w-md mx-auto mt-12 card"><Head title="Create account" sub="Citizen registration"/><form onSubmit={go}>{[['full_name','Full name','text'],['email','Email','email'],['mobile','Mobile','tel'],['password','Password (8+ characters)','password']].map(([k,l,t])=><Field key={k} label={l} type={t} required value={f[k]} onChange={e=>F({...f,[k]:e.target.value})}/>)}{err&&<p className="text-red-600">{err}</p>}<button className="btn w-full">Register</button></form></div>}
export function Dashboard(){const[rows,R]=useState([]),[ai,A]=useState(null);useEffect(()=>{api.get('/complaints').then(x=>R(x.data));api.get('/ai/status').then(x=>A(x.data))},[]);return <><Head title="Citizen dashboard" sub="Your civic reports at a glance"/><div className="grid md:grid-cols-4 gap-4">{[['Total',rows.length],['Pending',rows.filter(x=>['Submitted','Verified'].includes(x.status)).length],['In progress',rows.filter(x=>x.status==='In Progress').length],['Resolved',rows.filter(x=>x.status==='Resolved').length]].map(x=><div className="card stat-card" key={x[0]}><p className="muted text-sm font-semibold">{x[0]}</p><b className="block text-4xl mt-3">{x[1]}</b></div>)}</div><div className="card mt-5"><h3 className="font-bold mb-3">Recent complaints</h3><Table rows={rows.slice(0,6)}/></div><p className="muted text-xs mt-3">AI status: {ai?.ready?'Trained CNN loaded':'Demo/unavailable — no prediction generated'}</p></>}
export function Report(){const[f,F]=useState({title:'',description:'',category:'',address:'',latitude:'',longitude:''}),[file,Q]=useState(null),[pred,A]=useState(null),[msg,M]=useState('');async function analyze(){let d=new FormData();d.append('image',file);try{let r=await api.post('/ai/predict',d);A(r.data);if(r.data.predicted_category)F(v=>({...v,category:r.data.predicted_category}))}catch(e){M(e.response?.data?.error||'Analysis failed')}}function gps(){navigator.geolocation.getCurrentPosition(p=>F(v=>({...v,latitude:p.coords.latitude,longitude:p.coords.longitude})),()=>M('Location unavailable; enter address manually.'))}async function submit(e){e.preventDefault();let d=new FormData();Object.entries(f).forEach(([k,v])=>d.append(k,v));if(file)d.append('image',file);d.append('ai_mode',pred?.mode||'unavailable');if(pred?.confidence!=null)d.append('confidence',pred.confidence);if(pred?.department)d.append('department',pred.department);try{let r=await api.post('/complaints',d);M('Submitted. Complaint ID: '+r.data.complaint_code);F({title:'',description:'',category:'',address:'',latitude:'',longitude:''});Q(null);A(null)}catch(e){M(e.response?.data?.error||'Submit failed')}}return <><Head title="Report a civic issue" sub="Upload evidence, review AI assistance and submit a report"/><form className="card max-w-3xl space-y-4" onSubmit={submit}><Field label="Complaint title" value={f.title} onChange={e=>F({...f,title:e.target.value})} required/><label className="block"><span className="block text-sm font-semibold mb-2">Description</span><textarea className="field" value={f.description} onChange={e=>F({...f,description:e.target.value})}/></label><label className="block"><span className="block text-sm font-semibold mb-2">Category</span><select className="field" required value={f.category} onChange={e=>F({...f,category:e.target.value})}><option value="">Choose category</option>{cats.map(c=><option key={c}>{c}</option>)}</select></label><label className="block"><span className="block text-sm font-semibold mb-2">Image</span><input type="file" accept="image/*" capture="environment" onChange={e=>{Q(e.target.files[0]);A(null)}}/></label>{file&&<button type="button" className="btn" onClick={analyze}>Analyze image with CNN</button>}{pred&&<div className="bg-blue-50 p-4 rounded-xl"><b>AI: {pred.mode}</b><p>{pred.message}</p>{pred.predicted_category&&<p>Prediction: {pred.predicted_category} · {(pred.confidence*100).toFixed(1)}% · {pred.department}</p>}</div>}<button type="button" className="btn bg-slate-700" onClick={gps}>Use my GPS location</button><Field label="Address / landmark" value={f.address} onChange={e=>F({...f,address:e.target.value})}/><div className="grid grid-cols-2 gap-3"><Field label="Latitude" value={f.latitude} onChange={e=>F({...f,latitude:e.target.value})}/><Field label="Longitude" value={f.longitude} onChange={e=>F({...f,longitude:e.target.value})}/></div><button className="btn w-full">Submit complaint</button>{msg&&<p className="text-blue-700 text-sm break-all">{msg}</p>}</form></>}
function Table({rows}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-slate-400"><th className="p-2">Complaint</th><th className="p-2">Category</th><th className="p-2">Department</th><th className="p-2">Status</th></tr></thead>
        <tbody>{rows.map(report => (
          <tr className="border-t" key={report.complaint_code}>
            <td className="p-2">{report.complaint_code}<small className="block muted">{report.title}</small></td>
            <td className="p-2">{report.category}</td>
            <td className="p-2">{report.department_name || 'Unassigned'}</td>
            <td className="p-2 text-right"><span className={`pill ${report.status === 'Resolved' ? 'solved' : ''}`}>{report.status === 'Resolved' ? 'Solved' : report.status}</span></td>
          </tr>
        ))}</tbody>
      </table>
      {!rows.length && <p className="muted p-5">No complaints found.</p>}
    </div>
  );
}
export function Complaints(){const[rows,R]=useState([]),[q,Q]=useState(''),[status,setStatus]=useState('All'),[selected,setSelected]=useState(null),[detail,setDetail]=useState(null);useEffect(()=>{api.get('/complaints').then(x=>R(x.data))},[]);async function open(code){setSelected(code);try{const r=await api.get('/complaints/'+code);setDetail(r.data)}catch{setDetail(null)}}function exportCsv(){const filtered=rows.filter(x=>(x.complaint_code+x.title+x.category+x.status).toLowerCase().includes(q.toLowerCase())&&(status==='All'||x.status===status));const csv=['Complaint ID,Title,Category,Department,Status',...filtered.map(x=>[x.complaint_code,x.title,x.category,x.department_name||'',x.status].map(v=>'"'+String(v||'').replaceAll('"','""')+'"').join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='civicpulse-complaints.csv';a.click();URL.revokeObjectURL(url)}const filtered=rows.filter(x=>(x.complaint_code+x.title+x.category+x.status).toLowerCase().includes(q.toLowerCase())&&(status==='All'||x.status===status));return <><Head title="Complaints" sub="Search, filter, export, and inspect submitted reports"/><div className="grid md:grid-cols-[1fr_220px_auto] gap-3 mb-4"><div className="relative"><Search className="complaint-search-icon" size={17}/><input className="field complaint-search" placeholder="Search ID, title, category or status" value={q} onChange={e=>Q(e.target.value)}/></div><select className="field" value={status} onChange={e=>setStatus(e.target.value)}><option>All</option>{states.map(s=><option key={s}>{s}</option>)}</select><button className="btn" onClick={exportCsv}>Export CSV</button></div><div className="grid xl:grid-cols-[1fr_360px] gap-4"><div className="card"><Table rows={filtered}/>{filtered.map(r=><button key={'open-'+r.complaint_code} className="detail-row" onClick={()=>open(r.complaint_code)}>View {r.complaint_code} details →</button>)}</div>{selected&&<div className="card complaint-detail"><button className="ai-close float-right" onClick={()=>{setSelected(null);setDetail(null)}}><X size={17}/></button><p className="eyebrow">REPORT DETAILS</p>{detail?<><h2 className="text-xl font-bold mt-4">{detail.complaint.title}</h2><p className="muted text-sm mt-1">{detail.complaint.complaint_code}</p>{detail.complaint.image_url&&<img className="detail-image" src={'http://localhost:5000'+detail.complaint.image_url} alt="Complaint evidence"/>}<div className="detail-grid"><div><small>Category</small><b>{detail.complaint.category}</b></div><div><small>Department</small><b>{detail.complaint.department_name||'General Maintenance'}</b></div><div><small>Status</small><b>{detail.complaint.status}</b></div><div><small>Address</small><b>{detail.complaint.address||'Not provided'}</b></div></div><h3 className="font-bold mt-5 mb-3">Status history</h3><div className="timeline">{detail.history.map((h,i)=><div className="timeline-item" key={i}><CheckCircle2 size={16}/><div><b>{h.new_status}</b><small className="block muted">{h.remarks||'Status updated'}</small></div></div>)}</div></>:<p className="muted mt-5">Loading report details...</p>}</div>}</div></>}
export function Admin() {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyCode, setBusyCode] = useState('');
  const [detailCode, setDetailCode] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    api.get('/complaints', { params: { include_archived: showArchived } })
      .then(response => { if (active) setRows(response.data); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load reports.');
      });
    return () => { active = false; };
  }, [showArchived, refreshKey]);

  useEffect(() => {
    if (!detailCode) {
      setDetail(null);
      setDetailError('');
      setDetailLoading(false);
      return undefined;
    }

    let active = true;
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    api.get(`/complaints/${detailCode}`)
      .then(response => { if (active) setDetail(response.data); })
      .catch(requestError => {
        if (active) setDetailError(requestError.response?.data?.error || 'Could not load report details.');
      })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [detailCode]);

  async function changeStatus(code, status) {
    setBusyCode(code);
    setError('');
    try {
      await api.patch(`/admin/complaints/${code}`, { status });
      setMessage(`${code} updated.`);
      setRefreshKey(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update the report.');
    } finally {
      setBusyCode('');
    }
  }

  async function archiveReport(code) {
    if (!window.confirm(`Delete ${code}? It will be archived and can be restored by an admin.`)) return;
    setBusyCode(code);
    setError('');
    try {
      await api.delete(`/admin/complaints/${code}`);
      setMessage(`${code} archived.`);
      setRefreshKey(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not archive the report.');
    } finally {
      setBusyCode('');
    }
  }

  async function restoreReport(code) {
    setBusyCode(code);
    setError('');
    try {
      await api.post(`/admin/complaints/${code}/restore`);
      setMessage(`${code} restored.`);
      setRefreshKey(value => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not restore the report.');
    } finally {
      setBusyCode('');
    }
  }

  return (
    <>
      <Head title="Admin dashboard" sub="Review reports, update status, and archive reports when needed." />
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={showArchived} onChange={event => setShowArchived(event.target.checked)} />
        Show archived reports
      </label>
      {error && <p className="text-red-700 mb-4" role="alert">{error}</p>}
      {message && <p className="text-emerald-700 mb-4" role="status">{message}</p>}
      <div className="card space-y-4">
        {rows.map(report => (
          <div className="border-b pb-3" key={report.complaint_code}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <b>{report.complaint_code} · {report.title}</b>
                <p className="muted text-sm">{report.category} · {report.full_name} · {report.address || 'No address'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button className="btn secondary-btn" type="button" onClick={() => setDetailCode(detailCode === report.complaint_code ? '' : report.complaint_code)}>
                  {detailCode === report.complaint_code ? 'Hide details' : 'View details'}
                </button>
                {report.is_archived
                  ? <span className="pill">Archived</span>
                  : <select className="field max-w-48" aria-label={`Status for ${report.complaint_code}`} value={report.status} disabled={busyCode === report.complaint_code} onChange={event => changeStatus(report.complaint_code, event.target.value)}>
                      {states.map(status => <option key={status}>{status}</option>)}
                    </select>}
                {report.is_archived
                  ? <button className="btn secondary-btn" type="button" disabled={busyCode === report.complaint_code} onClick={() => restoreReport(report.complaint_code)}>Restore</button>
                  : <button className="btn" type="button" disabled={busyCode === report.complaint_code} onClick={() => archiveReport(report.complaint_code)}>Delete</button>}
              </div>
            </div>
            {detailCode === report.complaint_code && (
              <section className="complaint-detail mt-4" aria-live="polite">
                {detailError ? <p className="text-red-700" role="alert">{detailError}</p> : detailLoading || !detail
                  ? <p className="muted">Loading report details…</p>
                  : <>
                      <h3 className="text-xl font-bold">{detail.complaint.title}</h3>
                      <p className="muted text-sm mt-1">{detail.complaint.complaint_code}</p>
                      {detail.complaint.image_url && (
                        <>
                          <img className="detail-image-full" src={`${uploadBase}${detail.complaint.image_url}`} alt="Submitted issue evidence" />
                          <a className="mt-3 inline-block text-blue-700 underline" href={`${uploadBase}${detail.complaint.image_url}`} target="_blank" rel="noreferrer">
                            Open original photo
                          </a>
                        </>
                      )}
                      <div className="detail-grid mt-4">
                        <div><small>Reporter</small><b>{detail.complaint.full_name}</b></div>
                        <div><small>Category</small><b>{detail.complaint.category}</b></div>
                        <div><small>Status</small><b>{detail.complaint.status === 'Resolved' ? 'Solved' : detail.complaint.status}</b></div>
                        <div><small>Department</small><b>{detail.complaint.department_name || 'Unassigned'}</b></div>
                        <div><small>Address</small><b>{detail.complaint.address || 'Not provided'}</b></div>
                        {detail.complaint.latitude != null && detail.complaint.longitude != null && <div><small>Coordinates</small><b>{detail.complaint.latitude}, {detail.complaint.longitude}</b></div>}
                        {detail.complaint.created_at && <div><small>Submitted</small><b>{new Date(detail.complaint.created_at).toLocaleString()}</b></div>}
                        {detail.complaint.resolution_remarks && <div><small>Resolution notes</small><b>{detail.complaint.resolution_remarks}</b></div>}
                      </div>
                      {detail.complaint.description && <p className="mt-4 whitespace-pre-wrap">{detail.complaint.description}</p>}
                      <h4 className="font-bold mt-5 mb-3">Status history</h4>
                      {detail.history.length
                        ? <div className="timeline">{detail.history.map((item, index) => (
                            <div className="timeline-item" key={`${item.new_status}-${index}`}>
                              <CheckCircle2 size={16} />
                              <div><b>{item.new_status === 'Resolved' ? 'Solved' : item.new_status}</b><small className="block muted">{item.remarks || 'Status updated'} · {new Date(item.created_at).toLocaleString()}</small></div>
                            </div>
                          ))}</div>
                        : <p className="muted text-sm">No status updates have been recorded yet.</p>}
                    </>}
              </section>
            )}
          </div>
        ))}
        {!rows.length && <p className="muted">{showArchived ? 'No reports to show.' : 'No active reports.'}</p>}
      </div>
    </>
  );
}
export function Analytics(){
  const[data,setData]=useState(null);
  const[error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    api.get('/analytics')
      .then(response=>{if(active)setData(response.data)})
      .catch(requestError=>{if(active)setError(requestError.response?.data?.error||'Could not load analytics.')});
    return()=>{active=false};
  },[]);
  if(error)return <><Head title="Analytics" sub="Live figures calculated from database complaints"/><p className="text-red-700" role="alert">{error}</p></>;
  if(!data)return <p className="muted" role="status">Loading analytics…</p>;

  const categories=[...data.categories]
    .sort((a,b)=>(Number(b.count)||0)-(Number(a.count)||0))
    .map(item=>({label:item.category,count:Number(item.count)||0}));
  const monthlyCounts=new Map(data.monthly.map(item=>[item.month,Number(item.count)||0]));
  const allMonthly=data.monthly.map(item=>{
    const date=new Date(`${item.month}-01T00:00:00`);
    const label=Number.isNaN(date.getTime())?item.month:date.toLocaleDateString(undefined,{month:'short',year:'numeric'});
    return {label,count:Number(item.count)||0};
  });
  const now=new Date();
  const monthly=Array.from({length:12},(_,index)=>{
    const date=new Date(now.getFullYear(),now.getMonth()-11+index,1);
    const key=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
    return {
      label:date.toLocaleDateString(undefined,{month:'short',year:'2-digit'}),
      count:monthlyCounts.get(key)||0,
    };
  });
  const resolved=Number(data.totals.resolved)||0;
  const total=Number(data.totals.total)||0;
  const resolutionRate=total?Math.round(resolved/total*100):0;
  const topCategory=categories[0];
  const busiestMonth=allMonthly.reduce((best,item)=>!best||item.count>best.count?item:best,null);
  const maxCategoryCount=Math.max(1,...categories.map(item=>item.count));
  const categoryChartData={
    labels:categories.map(item=>item.label),
    datasets:[{label:'Reports',data:categories.map(item=>item.count),backgroundColor:'#f49a2f',borderRadius:8,barThickness:Math.min(56,Math.max(32,180/categories.length))}]
  };
  const monthlyChartData={
    labels:monthly.map(item=>item.label),
    datasets:[{label:'Reports',data:monthly.map(item=>item.count),borderColor:'#f49a2f',backgroundColor:'rgba(244,154,47,.14)',pointBackgroundColor:'#0b3829',pointBorderColor:'#f49a2f',pointBorderWidth:2,pointRadius:4,pointHoverRadius:6,tension:.3,fill:true}]
  };
  const categoryChartOptions={
    indexAxis:'y',
    responsive:true,
    maintainAspectRatio:false,
    color:'#e4eee5',
    plugins:{legend:{display:false},tooltip:{backgroundColor:'#092f23',titleColor:'#f4f6ed',bodyColor:'#e4eee5',borderColor:'#397251',borderWidth:1,callbacks:{label:context=>`${context.parsed.x} reports`}}},
    scales:{x:{beginAtZero:true,max:maxCategoryCount,ticks:{precision:0,stepSize:1,color:'#c4d2c8'},grid:{color:'rgba(196,210,200,.15)'},title:{display:true,text:'Number of reports',color:'#c4d2c8'},border:{color:'#397251'}},y:{ticks:{color:'#e4eee5'},grid:{display:false},border:{display:false}}}
  };
  const monthlyChartOptions={
    responsive:true,
    maintainAspectRatio:false,
    color:'#e4eee5',
    plugins:{legend:{display:false},tooltip:{backgroundColor:'#092f23',titleColor:'#f4f6ed',bodyColor:'#e4eee5',borderColor:'#397251',borderWidth:1,callbacks:{label:context=>`${context.parsed.y} reports`}}},
    scales:{x:{grid:{display:false},ticks:{autoSkip:true,maxRotation:0,color:'#c4d2c8'},border:{color:'#397251'}},y:{beginAtZero:true,ticks:{precision:0,color:'#c4d2c8'},grid:{color:'rgba(196,210,200,.15)'},title:{display:true,text:'Number of reports',color:'#c4d2c8'},border:{color:'#397251'}}}
  };

  return <>
    <Head title="Analytics" sub="See what is being reported and how the numbers change over time"/>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[['Total reports',data.totals.total],['Resolved',data.totals.resolved],['Pending',data.totals.pending],['In progress',data.totals.in_progress]].map(([label,value])=>
        <div className="card analytics-stat" key={label}>
          <p className="muted text-sm font-semibold">{label}</p>
          <b className="block text-3xl mt-2">{value||0}</b>
        </div>
      )}
    </div>
    <section className="card mt-5 analytics-insights" aria-labelledby="insights-title">
      <h2 className="font-bold" id="insights-title">Quick insights</h2>
      <div className="grid sm:grid-cols-3 gap-4 mt-4">
        <div><p className="muted text-sm">Most reported issue</p><b>{topCategory?.label||'No data yet'}</b>{topCategory&&<small className="block muted">{topCategory.count} reports</small>}</div>
        <div><p className="muted text-sm">Busiest month</p><b>{busiestMonth?.label||'No data yet'}</b>{busiestMonth&&<small className="block muted">{busiestMonth.count} reports</small>}</div>
        <div><p className="muted text-sm">Resolution rate</p><b>{resolutionRate}%</b><small className="block muted">of all reports resolved</small></div>
      </div>
    </section>
    <section className="card mt-5 analytics-chart" aria-labelledby="category-chart-title">
      <h2 className="text-lg font-bold" id="category-chart-title">Issue report distribution</h2>
      <p className="muted text-sm mt-1 mb-5">Bars scale to the highest reported issue category.</p>
      {categories.length?<div className="analytics-chart-canvas" style={{height:`${Math.min(520,Math.max(240,categories.length*76))}px`}}><Bar data={categoryChartData} options={categoryChartOptions}/></div>:<p className="muted text-sm">No issue reports to show yet.</p>}
    </section>
    <section className="card mt-5 analytics-chart" aria-labelledby="monthly-chart-title">
      <h2 className="text-lg font-bold" id="monthly-chart-title">Monthly reports · last 12 months</h2>
      <p className="muted text-sm mt-1 mb-5">Months without reports are shown as zero so the full reporting trend is visible.</p>
      {monthly.length?<div className="analytics-chart-canvas"><Line data={monthlyChartData} options={monthlyChartOptions}/></div>:<p className="muted text-sm">No monthly report history to show yet.</p>}
    </section>
  </>;
}
export function IssueMap() {
  const [reports, setReports] = useState([]);
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [mapError, setMapError] = useState('');

  useEffect(() => {
    api.get('/map/complaints')
      .then(response => setReports(response.data))
      .catch(requestError => {
        setMapError(requestError.response?.data?.error || 'Could not load map reports.');
      });
  }, []);

  const filtered = reports.filter(report =>
    (category === 'All' || report.category === category) &&
    (status === 'All' || report.status === status)
  );

  return (
    <>
      <Head title="Issue map" sub="Explore reports with GPS coordinates and filter by service or status" />
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <select className="field" value={category} onChange={event => setCategory(event.target.value)}>
          <option>All</option>
          {cats.map(item => <option key={item}>{item}</option>)}
        </select>
        <select className="field" value={status} onChange={event => setStatus(event.target.value)}>
          <option>All</option>
          {states.map(item => <option key={item}>{item}</option>)}
        </select>
        <div className="card py-3"><b>{filtered.length}</b><span className="muted text-sm ml-2">visible reports</span></div>
      </div>
      {mapError && <p className="text-red-700 mb-4" role="alert">{mapError}</p>}
      <div className="card map-card">
        <MapContainer center={[12.9716, 77.5946]} zoom={11} style={{ height: 520 }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
          {filtered.map(report => (
            <Marker key={report.complaint_code} position={[report.latitude, report.longitude]}>
              <Popup>
                <b>{report.complaint_code}</b><br />
                {report.title}<br />
                {report.category}<br />
                <span className="pill">{report.status}</span>
                <Link
                  to={`/complaints/${report.complaint_code}`}
                  className="ml-2 text-blue-700 underline font-semibold"
                  aria-label={`View details for ${report.complaint_code}`}
                  onClick={event => event.stopPropagation()}
                >
                  Details
                </Link>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </>
  );
}
