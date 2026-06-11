import { useState } from 'react';
import api from '../api/client';
import { Panel, SeverityBadge, Table } from '../components/ui';

/** SOC-style search using the backend query DSL (sourceIP:.. attackType:.. severity:..). */
export default function TrafficExplorer() {
  const [query, setQuery] = useState('severity:HIGH');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (e) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.get('/search', { params: { q: query, limit: 50 } });
      setResult(data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Traffic Explorer</h1>

      <form onSubmit={run} className="flex gap-2">
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="sourceIP:185.100.87.23 attackType:DDOS severity:CRITICAL minscore:60" />
        <button className="btn whitespace-nowrap" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      <div className="text-xs text-gray-500">
        Fields: <code>sourceIP</code>, <code>attackType</code>, <code>severity</code>, <code>minscore</code>, <code>maxscore</code>
      </div>

      {result && (
        <Panel title={`Results (${result.total})`}>
          <Table
            empty="No matches"
            columns={[
              { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
              { key: 'attackType', label: 'Attack' },
              { key: 'sourceIP', label: 'Source IP' },
              { key: 'threatScore', label: 'Score' },
              { key: 'timestamp', label: 'Time', render: (r) => new Date(r.timestamp).toLocaleString() },
            ]}
            rows={result.items}
          />
        </Panel>
      )}
    </div>
  );
}
