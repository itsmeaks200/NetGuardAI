import { useEffect, useState } from 'react';
import api from '../api/client';
import { useSocket } from '../hooks/useSocket';
import { Panel, StatCard, SeverityBadge, Table, Spinner } from '../components/ui';

export default function SOC() {
  const [threats, setThreats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [critical, setCritical] = useState([]);

  useEffect(() => {
    api.get('/analytics/threats').then(({ data }) => setThreats(data));
    api.get('/alerts', { params: { status: 'open', limit: 15 } }).then(({ data }) => setAlerts(data.items));
  }, []);

  useSocket(['alerts'], {
    'alert:new': (a) => setAlerts((prev) => [a, ...prev].slice(0, 15)),
    'alert:critical': (a) => setCritical((prev) => [a, ...prev].slice(0, 5)),
  });

  if (!threats) return <Spinner />;

  const sev = Object.fromEntries(threats.severity.map((s) => [s.severity, s.count]));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Security Operations Center</h1>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => (
          <StatCard key={s} label={s} value={sev[s] || 0} />
        ))}
      </div>

      {critical.length > 0 && (
        <div className="panel border-soc-critical/60 bg-soc-critical/10">
          <h3 className="text-sm font-semibold text-soc-critical mb-2">⚠ Critical Alerts (live)</h3>
          {critical.map((a, i) => (
            <div key={i} className="text-sm text-gray-200">{a.attackType} from {a.sourceIP} — score {a.threatScore}</div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Active Alerts">
          <Table
            empty="No open alerts"
            columns={[
              { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
              { key: 'attackType', label: 'Attack' },
              { key: 'sourceIP', label: 'Source' },
              { key: 'threatScore', label: 'Score' },
            ]}
            rows={alerts}
          />
        </Panel>

        <Panel title="Top Malicious IPs">
          <Table
            empty="No offenders yet"
            columns={[
              { key: 'sourceIP', label: 'IP' },
              { key: 'reputation', label: 'Reputation' },
              { key: 'attackCount', label: 'Attacks' },
            ]}
            rows={threats.offenders}
          />
        </Panel>
      </div>
    </div>
  );
}
