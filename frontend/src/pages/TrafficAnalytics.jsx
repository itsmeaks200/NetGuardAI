import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import api from '../api/client';
import { Panel, Spinner, Table } from '../components/ui';

const COLORS = ['#3b82f6', '#22c55e', '#eab308', '#f97316', '#a855f7', '#14b8a6'];

export default function TrafficAnalytics() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/analytics/traffic').then(({ data }) => setData(data));
  }, []);

  if (!data) return <Spinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Traffic Analytics</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Protocol Distribution">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={data.protocols} dataKey="count" nameKey="protocol" outerRadius={90} label>
                {data.protocols.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#121826', border: '1px solid #1f2937' }} />
            </PieChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Top Destination Ports">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.topPorts}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="port" stroke="#6b7280" fontSize={11} />
              <YAxis stroke="#6b7280" fontSize={11} />
              <Tooltip contentStyle={{ background: '#121826', border: '1px solid #1f2937' }} />
              <Bar dataKey="count" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <Panel title="Top Source IPs">
        <Table
          columns={[
            { key: 'sourceIP', label: 'Source IP' },
            { key: 'count', label: 'Flows' },
            { key: 'bytes', label: 'Bytes', render: (r) => (r.bytes || 0).toLocaleString() },
          ]}
          rows={data.topSources}
        />
      </Panel>
    </div>
  );
}
