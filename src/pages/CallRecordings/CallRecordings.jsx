import React, {useEffect, useRef, useState} from 'react';
import './CallRecordings.css';
const BASE = (import.meta.env.VITE_API_BASE || 'https://stood-rental-vigorous.ngrok-free.dev/api').replace(/\/+$/, '');
async function api(path, signal) {
  const token = localStorage.getItem('token');
  if (!token) throw new Error('Please log in.');
  const res = await fetch(`${BASE}/call-recordings${path}`, {
    headers: {Authorization: `Bearer ${token}`, 'ngrok-skip-browser-warning': 'true'},
    signal, cache: 'no-store'
  });
  if (!res.ok) { const body = await res.json().catch(()=>({})); throw new Error(body.message || body.detail || `Request failed (${res.status}).`); }
  return res;
}
const dt = value => value ? new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) : '—';
const duration = value => value == null ? '—' : `${Math.floor(value / 60)}:${String(value % 60).padStart(2,'0')}`;

export default function CallRecordings() {
  const [agent, setAgent] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [url, setUrl] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [updated, setUpdated] = useState(null);
  const [audioBusy, setAudioBusy] = useState(false);
  const audioRequest = useRef(null);
  const currentUrl = useRef('');
  const limit = 25;
  const clearAudio = () => {
    audioRequest.current?.abort();
    if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
    currentUrl.current = '';
    setUrl(''); setSelected(null); setAudioBusy(false);
  };
  useEffect(() => () => {
    audioRequest.current?.abort();
    if (currentUrl.current) URL.revokeObjectURL(currentUrl.current);
  }, []);
  useEffect(() => {
    let stopped=false, timer, controller;
    const token=localStorage.getItem('token');
    setRows([]); setUpdated(null);
    async function load(initial=false) {
      if(stopped || token!==localStorage.getItem('token')) return;
      controller=new AbortController();
      if(initial) setBusy(true);
      const q = new URLSearchParams({page: String(page), size: String(limit)});
      if (agent.trim()) q.set('agent', agent.trim());
      if (status) q.set('status', status);
      try {
        const r=await api(`/admin?${q}`,controller.signal);
        const data=await r.json();
        if(!stopped && token===localStorage.getItem('token')) {
          if(!Array.isArray(data)) throw new Error('Invalid recording list response');
          setRows(data);setUpdated(new Date());setError('');
        }
      }catch(e){if(!stopped)setError(e.message);}
      finally{if(!stopped){setBusy(false);timer=setTimeout(()=>load(),5000);}}
    }
    load(true);
    return()=>{stopped=true;clearTimeout(timer);controller?.abort();};
  }, [agent, status, page, refresh]);

  async function audio(row, download = false) {
    clearAudio();
    const c = new AbortController();
    audioRequest.current = c;
    setSelected(row); setAudioBusy(true); setError('');
    try {
      const r = await api(`/admin/${encodeURIComponent(row._id)}/audio?download=${download}`, c.signal);
      const blob = await r.blob();
      if (c.signal.aborted) return;
      const next = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = next; a.download = `${row._id}.wav`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(next), 60000);
        setSelected(null);
      } else {
        currentUrl.current = next; setUrl(next);
      }
    } catch(e) {
      if (!c.signal.aborted) setError(e.message);
    } finally {if (!c.signal.aborted) setAudioBusy(false);}
  }
  return <section className="cr-recordings">
    <div className="cr-head"><div><h1>Call Recordings</h1><p>Incoming and outgoing recordings · Auto-refresh every 5 seconds{updated ? ` · Updated ${dt(updated)}` : ""}</p></div>
      <button onClick={() => setRefresh(x => x + 1)}>Refresh</button></div>
    <div className="cr-filters">
      <label>Telecaller username<input value={agent} placeholder="All telecallers" onChange={e => {setAgent(e.target.value);setPage(0);clearAudio();}} /></label>
      <label>Recording status<select value={status} onChange={e => {setStatus(e.target.value);setPage(0);clearAudio();}}>
        <option value="">All statuses</option>
        {['READY','AWAITING_UPLOAD','UPLOADING','RECORDING_AUTHORIZED','AWAITING_CONSENT','WAITING_FOR_CONNECTION','NOT_RECORDED'].map(s => <option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}
      </select></label>
    </div>
    {error && <p role="alert" className="cr-error">{error}</p>}
    {selected && <div className="cr-player">
      <strong>{selected.leadName || selected.contactPerson || selected.leadMobile || selected._id}</strong><small>Playback contains the audio actually captured after consent. Use both stereo channels.</small>
      {audioBusy ? <p>Loading audio…</p> : url && <audio key={url} controls autoPlay src={url} preload="auto" onError={()=>setError("Audio cannot be played. Try downloading the file or contact your administrator.")}/>}
      <button onClick={clearAudio}>Close player</button>
    </div>}
    <div className="cr-table"><table><thead><tr>{['Date / Time','Direction','Telecaller','Customer','Phone','Call duration','Audio length','Call status','Recording','Actions'].map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r._id}><td>{dt(r.createdAt)}</td><td>{r.direction === "incoming" ? "Incoming" : "Outgoing"}</td><td>{r.agentUsername}</td><td>{r.leadName || r.contactPerson || '—'}</td><td>{r.leadMobile}</td><td>{duration(r.duration)}</td><td>{r.audioDurationMs == null ? "—" : duration(Math.floor(r.audioDurationMs/1000))}{r.audioDurationMs != null && r.duration > Math.floor(r.audioDurationMs/1000)+3 && <small style={{display:"block",color:"#92400e"}}>Shorter than call</small>}</td><td>{r.callStatus}</td><td>{r.recordingStatus?.replaceAll('_',' ')}</td><td>
      <button disabled={r.recordingStatus !== 'READY'} onClick={() => audio(r)}>Play</button>{' '}
      <button disabled={r.recordingStatus !== 'READY'} onClick={() => audio(r,true)}>Download</button>
    </td></tr>)}</tbody></table>{busy ? <p>Loading calls…</p> : !rows.length && <p>No matching calls.</p>}</div>
    <div className="cr-pagination"><button disabled={busy || page===0} onClick={() => setPage(x => x-1)}>Previous</button><span>Page {page+1}</span><button disabled={busy || rows.length<limit} onClick={() => setPage(x => x+1)}>Next</button></div>
  </section>;
}
