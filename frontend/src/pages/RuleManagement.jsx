import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Panel, SeverityBadge, Table } from '../components/ui';

const BLANK = {
  ruleName: '',
  severity: 'HIGH',
  matchLogic: 'ALL',
  action: 'ALERT',
  priority: 100,
  conditions: [{ field: 'features.synCount', operator: '>', value: 1000 }],
};

export default function RuleManagement() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState('');

  const load = () => api.get('/rules').then(({ data }) => setRules(data.items));
  useEffect(() => { load(); }, []);

  const addCondition = () =>
    setForm((f) => ({ ...f, conditions: [...f.conditions, { field: '', operator: '>', value: 0 }] }));

  const updateCondition = (i, key, val) =>
    setForm((f) => ({
      ...f,
      conditions: f.conditions.map((c, idx) => (idx === i ? { ...c, [key]: key === 'value' ? coerce(val) : val } : c)),
    }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/rules', form);
      setForm(BLANK);
      load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create rule');
    }
  };

  const toggle = (r) => api.patch(`/rules/${r.id}/toggle`, { enabled: !r.enabled }).then(load);
  const remove = (r) => api.delete(`/rules/${r.id}`).then(load);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Rule Management</h1>

      {isAdmin && (
        <Panel title="Create Detection Rule">
          {error && <div className="text-soc-critical text-sm mb-2">{error}</div>}
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <input className="input" placeholder="Rule name" value={form.ruleName}
                onChange={(e) => setForm({ ...form, ruleName: e.target.value })} />
              <select className="input" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                {['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => <option key={s}>{s}</option>)}
              </select>
              <select className="input" value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })}>
                {['ALERT', 'BLOCK', 'TAG'].map((a) => <option key={a}>{a}</option>)}
              </select>
              <select className="input" value={form.matchLogic} onChange={(e) => setForm({ ...form, matchLogic: e.target.value })}>
                <option value="ALL">Match ALL</option>
                <option value="ANY">Match ANY</option>
              </select>
            </div>

            {form.conditions.map((c, i) => (
              <div key={i} className="grid grid-cols-3 gap-3">
                <input className="input" placeholder="field (e.g. features.packetRate)" value={c.field}
                  onChange={(e) => updateCondition(i, 'field', e.target.value)} />
                <select className="input" value={c.operator} onChange={(e) => updateCondition(i, 'operator', e.target.value)}>
                  {['>', '>=', '<', '<=', '==', '!=', 'in', 'contains'].map((o) => <option key={o}>{o}</option>)}
                </select>
                <input className="input" placeholder="value" value={c.value}
                  onChange={(e) => updateCondition(i, 'value', e.target.value)} />
              </div>
            ))}
            <div className="flex gap-2">
              <button type="button" onClick={addCondition} className="text-soc-info text-sm hover:underline">+ condition</button>
              <button className="btn ml-auto">Create Rule</button>
            </div>
          </form>
        </Panel>
      )}

      <Panel title="Rules">
        <Table
          empty="No rules defined"
          columns={[
            { key: 'ruleName', label: 'Name' },
            { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
            { key: 'action', label: 'Action' },
            { key: 'priority', label: 'Priority' },
            { key: 'enabled', label: 'Status', render: (r) => (
              <span className={r.enabled ? 'text-soc-low' : 'text-gray-500'}>{r.enabled ? 'enabled' : 'disabled'}</span>
            ) },
            ...(isAdmin ? [{ key: 'actions', label: '', render: (r) => (
              <div className="flex gap-3">
                <button onClick={() => toggle(r)} className="text-soc-info hover:underline">{r.enabled ? 'disable' : 'enable'}</button>
                <button onClick={() => remove(r)} className="text-soc-critical hover:underline">delete</button>
              </div>
            ) }] : []),
          ]}
          rows={rules}
        />
      </Panel>
    </div>
  );
}

function coerce(v) {
  if (v === '') return v;
  const n = Number(v);
  return Number.isNaN(n) ? v : n;
}
