export const COLORS = { ALLOW: "#3ddc97", BLOCK: "#ff5c6c", FLAG: "#ffb347" };

export function DecisionBadge({ decision }) {
  const c = { ALLOW: "text-allow border-allow/40 bg-allow/10", BLOCK: "text-block border-block/40 bg-block/10", FLAG: "text-flag border-flag/40 bg-flag/10" }[decision];
  return <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${c}`}>{decision}</span>;
}
export function Card({ title, action, children, className = "" }) {
  return (
    <section className={`rounded-lg border border-edge bg-panel p-5 ${className}`}>
      {(title || action) && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-white">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}
export function StatCard({ label, value, color = "text-white", hint }) {
  return <Card><p className="text-sm text-mute">{label}</p><p className={`mt-1 text-3xl font-semibold ${color}`}>{value ?? "–"}</p>{hint && <p className="mt-1 text-xs text-mute">{hint}</p>}</Card>;
}
export function ErrorNote({ error }) {
  return error ? <p className="rounded border border-block/40 bg-block/10 p-3 text-sm text-block">{error}. Is the backend running on port 8000?</p> : null;
}
export function RuleChips({ rules = [] }) {
  return <div className="flex flex-wrap gap-1.5">{rules.length ? rules.map((r) => <span key={r} className="rounded bg-edge px-2 py-0.5 font-mono text-xs text-slate-300">{r}</span>) : <span className="text-xs text-mute">No rules triggered</span>}</div>;
}
export const ChartTip = { contentStyle: { background: "#111823", border: "1px solid #1f2a3a", borderRadius: 6, fontSize: 12 }, cursor: { fill: "#1f2a3a55" } };
