import { useState } from "react";
import { api } from "../api";
import usePoll from "../hooks/usePoll";
import { Card, DecisionBadge, RuleChips, ErrorNote } from "../components/ui";

export default function Monitor() {
  const [filter, setFilter] = useState("");
  const { data, error } = usePoll(() => api.get(`/logs?limit=50${filter ? `&decision=${filter}` : ""}`), 3000, [filter]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold text-white">Firewall Monitor</h1>
        <div className="flex gap-2">{["", "ALLOW", "FLAG", "BLOCK"].map((f) => <button key={f} onClick={() => setFilter(f)} className={`btn-ghost ${filter === f ? "!border-accent !text-accent" : ""}`}>{f || "All"}</button>)}</div></div>
      <ErrorNote error={error} />
      <Card title="Live decisions (refreshes every 3 seconds)">
        {data?.length === 0 && <p className="text-sm text-mute">No decisions yet. Send a prompt in the Playground or run the Simulator.</p>}
        <ul className="divide-y divide-edge">{(data || []).map((l) => (
          <li key={l.id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center">
            <div className="flex w-56 shrink-0 items-center gap-3"><DecisionBadge decision={l.decision} /><span className="text-xs text-mute">{new Date(l.created_at).toLocaleTimeString()} · {l.source}</span></div>
            <p className="flex-1 truncate text-sm" title={l.prompt}>{l.prompt}</p><RuleChips rules={l.rules} />
          </li>))}</ul>
      </Card>
    </div>
  );
}
