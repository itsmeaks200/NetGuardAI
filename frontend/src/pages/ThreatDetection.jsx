import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../api/client';
import { useSocket } from '../hooks/useSocket';
import { Panel, SeverityBadge, Table } from '../components/ui';

export default function ThreatDetection() {
  const [feed, setFeed] = useState([]);
  const [timeline, setTimeline] = useState([]);

  useEffect(() => {
    api.get('/analytics/threats').then(({ data }) =>
      setTimeline(data.timeline.map((t) => ({ time: new Date(t.bucket).toLocaleTimeString(), count: t.count, score: Math.round(t.avgScore) }))),
    );
  }, []);

  // Live attack feed: only show non-benign predictions.
  useSocket(['predictions'], {
    'prediction:new': (p) => {
      if (p.attackType === 'BENIGN') return;
      setFeed((prev) => [p, ...prev].slice(0, 40));
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Threat Detection</h1>

      <Panel title="Attack Timeline (per minute)">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={timeline}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="time" stroke="#6b7280" fontSize={11} />
            <YAxis stroke="#6b7280" fontSize={11} />
            <Tooltip contentStyle={{ background: '#121826', border: '1px solid #1f2937' }} />
            <Line type="monotone" dataKey="count" stroke="#ef4444" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="score" stroke="#eab308" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="Live Attack Feed">
        <Table
          empty="Listening for live attacks…"
          columns={[
            { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
            { key: 'attackType', label: 'Attack' },
            { key: 'sourceIP', label: 'Source IP' },
            { key: 'threatScore', label: 'Score' },
            { key: 'confidence', label: 'Confidence', render: (r) => `${Math.round((r.confidence || 0) * 100)}%` },
            { key: 'timestamp', label: 'Time', render: (r) => new Date(r.timestamp).toLocaleTimeString() },
          ]}
          rows={feed}
        />
      </Panel>
    </div>
  );
}
