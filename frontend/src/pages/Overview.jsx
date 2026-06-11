import { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import api from '../api/client';
import { useSocket } from '../hooks/useSocket';
import { StatCard, Panel, Spinner, SeverityBadge } from '../components/ui';

const COLORS = ['#3b82f6', '#ef4444', '#f97316', '#eab308', '#22c55e', '#a855f7', '#14b8a6'];

export default function Overview() {
  const [data, setData] = useState(null);
  const [liveAlerts, setLiveAlerts] = useState([]);

  const load = () => api.get('/analytics/overview').then(({ data }) => setData(data));
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  useSocket(['alerts'], {
    'alert:new': (a) => setLiveAlerts((prev) => [a, ...prev].slice(0, 8)),
  });

  if (!data) return <Spinner />;

  const pie = data.attackBreakdown.map((b) => ({ name: b.attackType, value: b.count }));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Traffic" value={data.totalTraffic.toLocaleString()} sub={`last ${data.window}`} />
        <StatCard label="Total Attacks" value={data.totalAttacks.toLocaleString()} accent="text-soc-high" />
        <StatCard label="Active Threats" value={data.activeThreats} accent="text-soc-critical" />
        <StatCard label="Avg Threat Score" value={data.avgThreatScore} sub="0–100" accent="text-soc-medium" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Attack Distribution">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" outerRadius={90} label>
                {pie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#121826', border: '1px solid #1f2937' }} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Live Alerts">
          <div className="space-y-2">
            {liveAlerts.length === 0 && <div className="text-gray-500 text-sm">Waiting for alerts…</div>}
            {liveAlerts.map((a, i) => (
              <div key={i} className="flex items-center justify-between text-sm border-b border-soc-border/50 pb-2">
                <div>
                  <SeverityBadge severity={a.severity} />
                  <span className="ml-2 text-gray-300">{a.attackType}</span>
                  <span className="ml-2 text-gray-500">{a.sourceIP}</span>
                </div>
                <span className="text-gray-500">score {a.threatScore}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
