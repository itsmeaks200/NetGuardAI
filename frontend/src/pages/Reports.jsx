import { useState } from 'react';
import api from '../api/client';
import { Panel, SeverityBadge, Table } from '../components/ui';

export default function Reports() {
  const [filters, setFilters] = useState({ attackType: '', severity: '', from: '', to: '' });
  const [rows, setRows] = useState([]);

  const params = () => {
    const p = {};
    Object.entries(filters).forEach(([k, v]) => { if (v) p[k] = v; });
    return p;
  };

  const run = async (e) => {
    e?.preventDefault();
    const { data } = await api.get('/reports', { params: params() });
    setRows(data.items);
  };

  const exportCsv = async () => {
    const { data } = await api.get('/reports', { params: { ...params(), format: 'csv' }, responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'netguard-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Historical Reports</h1>

      <Panel title="Filters">
        <form onSubmit={run} className="grid grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <select className="input" value={filters.attackType} onChange={(e) => setFilters({ ...filters, attackType: e.target.value })}>
            <option value="">All attacks</option>
            {['BENIGN', 'DDOS', 'BRUTE_FORCE', 'BOTNET', 'PORT_SCAN', 'INFILTRATION', 'WEB_ATTACK'].map((a) => <option key={a}>{a}</option>)}
          </select>
          <select className="input" value={filters.severity} onChange={(e) => setFilters({ ...filters, severity: e.target.value })}>
            <option value="">All severities</option>
            {['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => <option key={s}>{s}</option>)}
          </select>
          <input className="input" type="datetime-local" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          <input className="input" type="datetime-local" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          <div className="flex gap-2">
            <button className="btn">Run</button>
            <button type="button" onClick={exportCsv} className="btn bg-soc-low/80 hover:bg-soc-low">Export CSV</button>
          </div>
        </form>
      </Panel>

      <Panel title={`Results (${rows.length})`}>
        <Table
          empty="Run a report to see results"
          columns={[
            { key: 'timestamp', label: 'Time', render: (r) => new Date(r.timestamp).toLocaleString() },
            { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
            { key: 'attackType', label: 'Attack' },
            { key: 'sourceIP', label: 'Source IP' },
            { key: 'threatScore', label: 'Score' },
          ]}
          rows={rows}
        />
      </Panel>
    </div>
  );
}
