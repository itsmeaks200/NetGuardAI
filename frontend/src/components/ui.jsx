/** Small shared presentational components used across SOC pages. */

const SEVERITY_STYLES = {
  INFO: 'bg-soc-info/20 text-soc-info border-soc-info/40',
  LOW: 'bg-soc-low/20 text-soc-low border-soc-low/40',
  MEDIUM: 'bg-soc-medium/20 text-soc-medium border-soc-medium/40',
  HIGH: 'bg-soc-high/20 text-soc-high border-soc-high/40',
  CRITICAL: 'bg-soc-critical/20 text-soc-critical border-soc-critical/40',
};

export function SeverityBadge({ severity }) {
  const style = SEVERITY_STYLES[severity] || SEVERITY_STYLES.INFO;
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${style}`}>{severity}</span>
  );
}

export function StatCard({ label, value, sub, accent = 'text-gray-100' }) {
  return (
    <div className="panel">
      <div className="text-xs uppercase tracking-wide text-gray-400">{label}</div>
      <div className={`text-3xl font-bold mt-1 ${accent}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500 mt-1">{sub}</div>}
    </div>
  );
}

export function Panel({ title, children, actions }) {
  return (
    <div className="panel">
      {(title || actions) && (
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export function Spinner() {
  return <div className="text-gray-500 text-sm animate-pulse">Loading…</div>;
}

export function Table({ columns, rows, empty = 'No data' }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-400 border-b border-soc-border">
            {columns.map((c) => (
              <th key={c.key} className="py-2 pr-4 font-medium">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-6 text-center text-gray-500">{empty}</td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={row.id || i} className="border-b border-soc-border/50 hover:bg-white/5">
                {columns.map((c) => (
                  <td key={c.key} className="py-2 pr-4 text-gray-300">
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
