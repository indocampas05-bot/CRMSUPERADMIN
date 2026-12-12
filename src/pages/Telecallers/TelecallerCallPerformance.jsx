// src/pages/Telecallers/TelecallerCallPerformance.jsx
// NEW FILE. Call performance for ONE telecaller, from real call records.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiX, FiPhone, FiPhoneCall, FiThumbsUp, FiPhoneMissed, FiClock, FiRefreshCw } from 'react-icons/fi';
import { telecallerService } from '../../services/telecallerService';
import PeriodFilter, { DEFAULT_FILTER, filterLabel } from '../../components/PeriodFilter/PeriodFilter';

export const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
];

export const formatTalkTime = (secs) => {
  const s = Math.max(0, Number(secs) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m ${r}s`;
  if (m > 0) return `${m}m ${r}s`;
  return `${r}s`;
};

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

const TelecallerCallPerformance = ({ telecaller, onClose }) => {
  const [filter, setFilter] = useState(DEFAULT_FILTER); // { period } or { from, to }
  const expectedPeriod = filter.from ? 'custom' : String(filter.period || 'today').toLowerCase();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeq = useRef(0);

  const load = useCallback(async (silent = false) => {
    if (!telecaller?.id) return;
    const seq = ++requestSeq.current;
    if (!silent) setLoading(true);
    setError('');
    if (!silent) setData(null); // preserve data during background refresh
    try {
      const res = await telecallerService.getCallPerformance(telecaller.id, filter);
      // Ignore late answers for an older period / another telecaller.
      if (seq !== requestSeq.current) return;
      if (res?.telecallerId !== telecaller.id || res?.period !== expectedPeriod || !Number.isFinite(res?.totalCalls) || !Number.isFinite(res?.talkSecs)) {
        throw new Error('Received data for a different telecaller or period');
      }
      setData(res);
    } catch (e) {
      if (seq === requestSeq.current) setError(e.message || 'Could not load performance');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [telecaller?.id, filter, expectedPeriod]);

  useEffect(() => {
    let cancelled=false, timer;
    const refresh=async()=>{ if(!document.hidden) await load(true); if(!cancelled)timer=setTimeout(refresh,5000); };
    load().finally(()=>{if(!cancelled)timer=setTimeout(refresh,5000);});
    return ()=>{cancelled=true;clearTimeout(timer);++requestSeq.current;};
  }, [load]);

  const total = data?.totalCalls || 0;
  const cards = [
    { label: 'Total Calls', value: total, icon: <FiPhone />, bg: '#e0e7ff', color: '#4338ca' },
    { label: 'Answered Calls', value: data?.answered || 0, sub: `${pct(data?.answered || 0, total)}%`, icon: <FiPhoneCall />, bg: '#dcfce7', color: '#16a34a' },
    { label: 'Interested Calls', value: data?.interested || 0, sub: `${pct(data?.interested || 0, total)}%`, icon: <FiThumbsUp />, bg: '#fef3c7', color: '#b45309' },
    { label: 'Not Answering Calls', value: data?.notAnswered || 0, sub: `${pct(data?.notAnswered || 0, total)}%`, icon: <FiPhoneMissed />, bg: '#fee2e2', color: '#dc2626' },
    { label: 'Total Talk Time', value: formatTalkTime(data?.talkSecs), icon: <FiClock />, bg: '#e0f2fe', color: '#0369a1' },
  ];

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 760, maxHeight: '90vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: 24 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, color: '#1e1e2f' }}>📊 {telecaller.fullName || telecaller.username}</h2>
            <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
              {telecaller.employeeId} · {telecaller.username}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={load} disabled={loading} title="Refresh" style={iconBtn}><FiRefreshCw /></button>
            <button onClick={onClose} title="Close" style={iconBtn}><FiX /></button>
          </div>
        </div>

        <div style={{ margin: '18px 0 6px' }}>
          <PeriodFilter value={filter} onChange={setFilter} disabled={loading} />
        </div>
        <div style={{ fontSize: 12, color: '#6b7280', minHeight: 18 }}>
          {data && `${filterLabel(filter)}: ${fmtDate(data.from)} – ${fmtDate(data.to)} (IST)`}
        </div>

        {error ? (
          <div style={{ marginTop: 16, padding: 14, borderRadius: 10, background: '#fee2e2', color: '#b91c1c' }}>
            {error} <button onClick={load} style={{ marginLeft: 8, cursor: 'pointer' }}>Retry</button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 14 }}>
            {cards.map((c) => (
              <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, border: '1px solid #eee', borderRadius: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: c.bg, color: c.color, fontSize: 20 }}>
                  {c.icon}
                </div>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#1e1e2f' }}>
                    {loading ? '…' : c.value}
                    {!loading && c.sub && <span style={{ fontSize: 12, fontWeight: 600, color: c.color, marginLeft: 6 }}>{c.sub}</span>}
                  </div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>{c.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const iconBtn = { border: '1px solid #e5e7eb', background: '#fff', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' };

export default TelecallerCallPerformance;

