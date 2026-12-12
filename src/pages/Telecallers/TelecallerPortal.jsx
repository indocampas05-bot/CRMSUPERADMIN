import React, { useEffect, useState } from 'react';
import { FiX, FiRefreshCw } from 'react-icons/fi';
import { reportService } from '../../services/reportService';
import './TelecallerPortal.css';

const fmt = v => v == null ? '—' : Number(v).toLocaleString('en-IN');
const currency = v => v == null ? '—' : Number(v).toLocaleString('en-IN',{style:'currency',currency:'INR'});
const time = secs => secs == null ? '—' : `${Math.floor(secs/3600)}h ${Math.floor(secs%3600/60)}m ${secs%60}s`;
const permission = v => {
  if (typeof v === 'boolean') return v ? 'Allowed' : 'Not allowed';
  if (!v || typeof v !== 'object') return 'Not configured';
  const allowed = Object.entries(v).filter(([,val])=>val === true).map(([key])=>key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' '));
  return allowed.length ? allowed.join(', ') : 'Not allowed';
};
export default function TelecallerPortal({telecaller,onClose}) {
  const username=telecaller?.username;
  const [period,setPeriod]=useState('TODAY');
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let alive=true,timer;
    setData(null);setError('');setLoading(true);
    async function poll(){
      try{
        if(!username)throw new Error('Telecaller login username is missing.');
        const result=await reportService.getTelecallerReport(username,period);
        if(!result?.summary || result.username!==username || result.profile?.id!==telecaller.id)
          throw new Error('The server returned a different account or an incomplete report.');
        if(alive){setData(result);setError('');}
      }catch(e){if(alive)setError(e.message||'Could not load telecaller data');}
      finally{if(alive){setLoading(false);timer=setTimeout(poll,5000);}}
    }
    poll();return()=>{alive=false;clearTimeout(timer);};
  },[username,telecaller.id,period,refresh]);
  useEffect(()=>{
    const close=e=>{if(e.key==='Escape')onClose();};
    document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);
  },[onClose]);
  const profile=data?.profile || telecaller;
  const m=data?.summary;
  const stats=[
    ['Total Calls',fmt(m?.callsMade)],['Answered Calls',fmt(m?.connectedCalls)],['Not Answered',fmt(m?.missedCalls)],['Unresolved / Ringing',fmt(m?.unresolvedCalls)],
    ['Incoming Calls',fmt(m?.incomingCalls)],['Outgoing Calls',fmt(m?.outgoingCalls)],['Interested Calls',fmt(m?.interestedCalls)],['Total Talk Time',time(m?.talkSecs)]
  ];
  const snapshot=[['Assigned leads',fmt(m?.assignedLeads)],['Accessible district leads',fmt(m?.availableDistrictLeads)],['Pending follow-ups',fmt(m?.followUps)],['Converted leads',fmt(m?.clientsConverted)],['Verified payments collected',currency(m?.verifiedPaymentsCollected)]];
  return <div className="tcp-overlay" onClick={onClose}>
    <section className="tcp-modal" role="dialog" aria-modal="true" aria-labelledby="tcp-title" onClick={e=>e.stopPropagation()}>
      <header className="tcp-header"><div><p>TELECALLER PROFILE & PERFORMANCE</p><h2 id="tcp-title">{profile?.fullName || username || 'Telecaller'}</h2><span>{profile?.employeeId || 'Employee ID unavailable'} · {username || 'No login username'}</span></div><button type="button" onClick={onClose} aria-label="Close" autoFocus><FiX/></button></header>
      <div className="tcp-content">
        <div className="tcp-profile"><div><small>Account status</small><strong>{profile?.status || 'Not specified'}</strong></div><div><small>Districts</small><strong>{(profile?.districts||[]).join(', ')||'Not assigned'}</strong></div><div><small>Categories</small><strong>{(profile?.categories||[]).join(', ')||'Not assigned'}</strong></div></div>
        <div className="tcp-toolbar"><h3>Call performance</h3><select aria-label="Performance period" value={period} onChange={e=>setPeriod(e.target.value)}>{[['TODAY','Today'],['WEEK','This week'],['MONTH','This month'],['YEAR','This year'],['ALL','All time']].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select><button type="button" onClick={()=>setRefresh(v=>v+1)} title="Refresh"><FiRefreshCw/> Refresh</button></div>
        {error && <p role="alert" className="tcp-error">{error}{data?' — showing last successful refresh.':''}</p>}
        <p className="tcp-updated" role="status">{loading?'Loading server data…':data?.generatedAt?`Last refreshed: ${new Date(data.generatedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}`:'No server data available'}</p>
        <div className="tcp-grid">{stats.map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>
        <h3>Current lead & payment totals <small>(all time)</small></h3><div className="tcp-grid">{snapshot.map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>
        <h3>Configured permissions</h3><div className="tcp-profile">{Object.entries(profile?.permissions||{}).length?Object.entries(profile.permissions).map(([key,val])=><div key={key}><small>{key.replace(/([a-z])([A-Z])/g,'$1 $2')}</small><strong>{permission(val)}</strong></div>):<span>Permissions not configured.</span>}</div>
      </div><footer className="tcp-footer"><small>Read-only view · Call metrics use the selected period. Current lead and payment totals are not historical snapshots.</small><button type="button" onClick={onClose}>Close</button></footer>
    </section></div>;
}
