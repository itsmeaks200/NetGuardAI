import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../api/client';
import { Panel, Spinner } from '../components/ui';

export default function ModelInsights() {
  const [models, setModels] = useState(null);

  useEffect(() => {
    api.get('/reports/models').then(({ data }) => setModels(data)).catch(() => setModels({ error: true }));
  }, []);

  if (!models) return <Spinner />;

  const evalReport = models.evaluation;
  const weights = Object.entries(models.weights || {}).map(([name, w]) => ({ name, weight: w }));

  const comparison = evalReport
    ? ['xgboost', 'lightgbm', 'catboost', 'ensemble'].map((m) => {
        const src = m === 'ensemble' ? evalReport.ensemble : evalReport.perModel?.[m];
        return src ? { model: m, accuracy: +(src.accuracy * 100).toFixed(1), f1: +(src.f1_macro * 100).toFixed(1) } : null;
      }).filter(Boolean)
    : [];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Model Insights</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Ensemble Voting Weights">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={weights}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="name" stroke="#6b7280" fontSize={11} />
              <YAxis stroke="#6b7280" fontSize={11} />
              <Tooltip contentStyle={{ background: '#121826', border: '1px solid #1f2937' }} />
              <Bar dataKey="weight" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
          <div className="text-xs text-gray-500 mt-2">
            Models loaded: {models.modelsLoaded ? 'trained ensemble' : 'heuristic fallback'} ·
            members: {(models.members || []).join(', ')}
          </div>
        </Panel>

        <Panel title="Model Comparison (Accuracy vs F1)">
          {comparison.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={comparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="model" stroke="#6b7280" fontSize={11} />
                <YAxis stroke="#6b7280" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: '#121826', border: '1px solid #1f2937' }} />
                <Bar dataKey="accuracy" fill="#22c55e" />
                <Bar dataKey="f1" fill="#eab308" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-sm text-gray-500">No evaluation report yet. Train models to populate metrics.</div>
          )}
        </Panel>
      </div>

      {evalReport && (
        <Panel title="Confusion Matrix (weighted ensemble)">
          <ConfusionMatrix matrix={evalReport.ensemble.confusion_matrix} classes={evalReport.classes} />
        </Panel>
      )}
    </div>
  );
}

function ConfusionMatrix({ matrix, classes }) {
  const max = Math.max(1, ...matrix.flat());
  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead>
          <tr>
            <th className="p-2 text-gray-500">actual ↓ / pred →</th>
            {classes.map((c) => <th key={c} className="p-2 text-gray-400">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              <td className="p-2 text-gray-400">{classes[i]}</td>
              {row.map((v, j) => (
                <td key={j} className="p-2 text-center text-gray-200"
                  style={{ background: `rgba(59,130,246,${v / max})` }}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
