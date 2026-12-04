import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { api } from "../api";
import usePoll from "../hooks/usePoll";
import { Card, DecisionBadge, RuleChips, ErrorNote, ChartTip } from "../components/ui";

export default function Logs() {
  const [q, setQ] = useState(""); const [d, setD] = useState("");
  const { data: logs, error } = usePoll(() => api.get(`/logs?limit=200&q=${encodeURIComponent(q)}${d ? `&decision=${d}` : ""}`), 0, [q, d]);
  const { data: s } = usePoll(() => api.get("/stats"));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white">Security Logs & Analytics</h1>
      <ErrorNote error={error} />
      <Card title="Rule frequency">
        <div className="h-56"><ResponsiveContainer><BarChart data={s?.top_rules || []}><CartesianGrid stroke="#1f2a3a" vertical={false} />
          <XAxis dataKey="rule" stroke="#8294ad" fontSize={11} /><YAxis stroke="#8294ad" fontSize={11} allowDecimals={false} /><Tooltip {...ChartTip} /><Bar dataKey="count" fill="#ffb347" /></BarChart></ResponsiveContainer></div>
      </Card>
      <Card title="Event log" action={<div className="flex gap-2"><input className="field !w-56" placeholder="Search prompts" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field !w-28" value={d} onChange={(e) => setD(e.target.value)}><option value="">All</option><option>ALLOW</option><option>FLAG</option><option>BLOCK</option></select></div>}>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-mute"><tr><th className="pb-2">Time</th><th>Source</th><th>Decision</th><th>Score</th><th>Prompt</th><th>Rules</th></tr></thead>
          <tbody>{(logs || []).map((l) => <tr key={l.id} className="border-t border-edge align-top"><td className="py-2 pr-3 whitespace-nowrap text-xs text-mute">{new Date(l.created_at).toLocaleString()}</td><td>{l.source}</td>
            <td><DecisionBadge decision={l.decision} /></td><td>{l.score}</td><td className="max-w-sm truncate pr-3" title={l.prompt}>{l.prompt}</td><td><RuleChips rules={l.rules} /></td></tr>)}</tbody></table></div>
      </Card>
    </div>
  );
}
