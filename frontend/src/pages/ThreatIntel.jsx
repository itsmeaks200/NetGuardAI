import { useEffect, useState } from 'react';
import api from '../api/client';
import { Panel, Table, Spinner } from '../components/ui';

export default function ThreatIntel() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    api.get('/threat-intel', { params: { limit: 50 } }).then(({ data }) => setItems(data.items));
  }, []);

  if (!items) return <Spinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Threat Intelligence</h1>
      <Panel title="Repeat Offenders & Reputation">
        <Table
          empty="No intelligence gathered yet"
          columns={[
            { key: 'sourceIP', label: 'Source IP' },
            { key: 'reputation', label: 'Reputation', render: (r) => (
              <span className={r.reputation > 60 ? 'text-soc-critical' : r.reputation > 30 ? 'text-soc-high' : 'text-gray-300'}>{r.reputation}</span>
            ) },
            { key: 'attackCount', label: 'Attacks' },
            { key: 'attackTypes', label: 'Types', render: (r) => Object.keys(r.attackTypes || {}).join(', ') || '—' },
            { key: 'lastSeen', label: 'Last Seen', render: (r) => new Date(r.lastSeen).toLocaleString() },
          ]}
          rows={items}
        />
      </Panel>
    </div>
  );
}
