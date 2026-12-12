// src/pages/Telecallers/TelecallerPerformanceDetails.jsx
// REPLACES the old file. The old version filled the table with Math.random()
// values and a stored "performance" field. Every number here now comes from
// the real call records, per telecaller and per selected period.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { FiDownload, FiSearch, FiChevronDown, FiChevronUp, FiPhone, FiPhoneCall, FiThumbsUp, FiPhoneMissed, FiClock, FiRefreshCw, FiBarChart2 } from 'react-icons/fi';
import { telecallerService } from '../../services/telecallerService';
import { formatTalkTime } from './TelecallerCallPerformance';
import PeriodFilter, { DEFAULT_FILTER, filterLabel } from '../../components/PeriodFilter/PeriodFilter';

const COLUMNS = [
  { key: 'fullName', label: 'Telecaller' },
  { key: 'totalCalls', label: 'Total Calls' },
  { key: 'answered', label: 'Answered' },
  { key: 'interested', label: 'Interested' },
  { key: 'notAnswered', label: 'Not Answering' },
  { key: 'talkSecs', label: 'Total Talk Time' },
];

const TelecallerPerformanceDetails = ({ onViewTelecaller }) => {
  const [filter, setFilter] = useState(DEFAULT_FILTER); // { period } or { from, to }
  const expectedPeriod = filter.from ? 'custom' : String(filter.period || "today").toLowerCase();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState('fullName');
  const [sortDirection, setSortDirection] = useState('asc');
  const requestSeq = useRef(0);

  const load = useCallback(async (silent = false) => {
    const seq = ++requestSeq.current;
    if (!silent) setLoading(true);
    setError('');
    if (!silent) setRows([]);
    try {
      const res = await telecallerService.getAllCallPerformance(filter);
      if (seq !== requestSeq.current) return; // a newer period was selected
      if(!Array.isArray(res) || res.some(r=>r.period!==expectedPeriod || !r.telecallerId || !Number.isFinite(r.totalCalls) || !Number.isFinite(r.talkSecs))) throw new Error("Invalid performance data or date range from server");
      setRows(res);
    } catch (e) {
      if (seq === requestSeq.current) setError(e.message || 'Could not load performance');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [filter, expectedPeriod]);

  useEffect(() => {
    let cancelled=false, timer;
    const refresh=async()=>{ if(!document.hidden) await load(true); if(!cancelled)timer=setTimeout(refresh,5000); };
    load().finally(()=>{if(!cancelled)timer=setTimeout(refresh,5000);});
    return ()=>{cancelled=true;clearTimeout(timer);++requestSeq.current;};
  }, [load]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    const data = rows.filter((r) => !q
      || (r.fullName || '').toLowerCase().includes(q)
      || (r.username || '').toLowerCase().includes(q)
      || (r.employeeId || '').toLowerCase().includes(q));
    return [...data].sort((a, b) => {
      let av = a[sortField] ?? 0;
      let bv = b[sortField] ?? 0;
      if (typeof av === 'string' || typeof bv === 'string') {
        av = String(av).toLowerCase();
        bv = String(bv).toLowerCase();
      }
      if (av < bv) return sortDirection === 'asc' ? -1 : 1;
      if (av > bv) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [rows, search, sortField, sortDirection]);

  const summary = useMemo(() => filteredData.reduce((s, r) => ({
    totalCalls: s.totalCalls + (r.totalCalls || 0),
    answered: s.answered + (r.answered || 0),
    interested: s.interested + (r.interested || 0),
    notAnswered: s.notAnswered + (r.notAnswered || 0),
    talkSecs: s.talkSecs + (r.talkSecs || 0),
  }), { totalCalls: 0, answered: 0, interested: 0, notAnswered: 0, talkSecs: 0 }), [filteredData]);

  const handleSort = (field) => {
    if (sortField === field) setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortField(field); setSortDirection(field === 'fullName' ? 'asc' : 'desc'); }
  };

  const periodLabel = filterLabel(filter);

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(filteredData.map((r) => ({
      'Telecaller Name': r.fullName,
      'Employee ID': r.employeeId,
      Username: r.username,
      Period: periodLabel,
      'Total Calls': r.totalCalls,
      'Answered Calls': r.answered,
      'Interested Calls': r.interested,
      'Not Answering Calls': r.notAnswered,
      'Total Talk Time': formatTalkTime(r.talkSecs),
      'Talk Time (seconds)': r.talkSecs,
    })));
    ws['!cols'] = [{ wch: 25 }, { wch: 15 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Telecaller Performance');
    XLSX.writeFile(wb, `Telecaller_Performance_${(filter.from ? `${filter.from}${filter.to ? `_to_${filter.to}` : ''}` : filter.period)}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const summaryCards = [
    { label: 'Total Calls', value: summary.totalCalls, icon: <FiPhone />, bg: '#e0e7ff', color: '#4338ca' },
    { label: 'Answered Calls', value: summary.answered, icon: <FiPhoneCall />, bg: '#dcfce7', color: '#16a34a' },
    { label: 'Interested Calls', value: summary.interested, icon: <FiThumbsUp />, bg: '#fef3c7', color: '#b45309' },
    { label: 'Not Answering Calls', value: summary.notAnswered, icon: <FiPhoneMissed />, bg: '#fee2e2', color: '#dc2626' },
    { label: 'Total Talk Time', value: formatTalkTime(summary.talkSecs), icon: <FiClock />, bg: '#e0f2fe', color: '#0369a1' },
  ];

  return (
    <div className="tc-performance-details">
      <div className="perf-header">
        <div>
          <h2 className="perf-title">📊 Telecaller Call Performance</h2>
          <p className="perf-subtitle">{periodLabel} · from real call records, per telecaller</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="export-btn" onClick={load} disabled={loading}><FiRefreshCw /> Refresh</button>
          <button className="export-btn" onClick={handleExport} disabled={loading || !filteredData.length}><FiDownload /> Export to Excel</button>
        </div>
      </div>

      <div style={{ margin: '4px 0 14px' }}>
        <PeriodFilter value={filter} onChange={setFilter} disabled={loading} />
      </div>

      <div className="perf-summary-grid">
        {summaryCards.map((c) => (
          <div className="perf-summary-card" key={c.label}>
            <div className="perf-summary-icon" style={{ background: c.bg, color: c.color }}>{c.icon}</div>
            <div>
              <div className="perf-summary-value">{loading ? '…' : error && !rows.length ? '—' : c.value}</div>
              <div className="perf-summary-label">{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="perf-toolbar">
        <div className="perf-search-box">
          <FiSearch />
          <input placeholder="Search by name, username or ID..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {error && (
        <div style={{ padding: 12, borderRadius: 10, background: '#fee2e2', color: '#b91c1c', marginBottom: 12 }}>
          {error} <button onClick={load} style={{ marginLeft: 8, cursor: 'pointer' }}>Retry</button>
        </div>
      )}

      <div className="perf-table-container">
        <table className="perf-table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} onClick={() => handleSort(c.key)} className="sortable">
                  {c.label}
                  {sortField === c.key && (sortDirection === 'asc' ? <FiChevronUp /> : <FiChevronDown />)}
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={COLUMNS.length + 1} className="perf-empty">Loading {periodLabel.toLowerCase()}…</td></tr>
            ) : filteredData.length === 0 ? (
              <tr><td colSpan={COLUMNS.length + 1} className="perf-empty">No telecallers match your search.</td></tr>
            ) : filteredData.map((r) => (
              <tr key={r.telecallerId}>
                <td className="cell-name">
                  <div className="cell-name-content">
                    <span>{r.fullName || r.username}</span>
                    <span className="cell-id">{r.employeeId}</span>
                  </div>
                </td>
                <td>{r.totalCalls}</td>
                <td className="cell-success">{r.answered}</td>
                <td className="cell-interest">{r.interested}</td>
                <td className="cell-warning">{r.notAnswered}</td>
                <td>{formatTalkTime(r.talkSecs)}</td>
                <td>
                  {onViewTelecaller && (
                    <button
                      className="perf-filter-clear"
                      onClick={() => onViewTelecaller({ id: r.telecallerId, fullName: r.fullName, username: r.username, employeeId: r.employeeId })}
                    >
                      <FiBarChart2 /> Details
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="perf-footer">
        <span>Showing {filteredData.length} of {rows.length} telecallers</span>
      </div>
    </div>
  );
};

export default TelecallerPerformanceDetails;

