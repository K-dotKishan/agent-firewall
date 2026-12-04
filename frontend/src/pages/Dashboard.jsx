import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { api } from "../api";
import usePoll from "../hooks/usePoll";
import { Card, StatCard, ErrorNote, COLORS, ChartTip } from "../components/ui";

export default function Dashboard() {
  const { data: s, error } = usePoll(() => api.get("/stats"), 5000);
  const pie = s ? [["ALLOW", s.allow], ["BLOCK", s.block], ["FLAG", s.flag]].map(([name, value]) => ({ name, value })) : [];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white">Dashboard</h1>
      <ErrorNote error={error} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Requests inspected" value={s?.total} hint={`${s?.tool_events ?? 0} tool calls`} />
        <StatCard label="Allowed" value={s?.allow} color="text-allow" />
        <StatCard label="Blocked" value={s?.block} color="text-block" hint={`${s?.block_rate ?? 0}% block rate`} />
        <StatCard label="Flagged" value={s?.flag} color="text-flag" hint={`Avg risk ${s?.avg_score ?? 0}`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Decisions over time" className="lg:col-span-2">
          <div className="h-72"><ResponsiveContainer><BarChart data={s?.timeline || []}>
            <CartesianGrid stroke="#1f2a3a" vertical={false} /><XAxis dataKey="time" stroke="#8294ad" fontSize={11} /><YAxis stroke="#8294ad" fontSize={11} allowDecimals={false} />
            <Tooltip {...ChartTip} /><Legend />
            {["ALLOW", "FLAG", "BLOCK"].map((k) => <Bar key={k} dataKey={k} stackId="a" fill={COLORS[k]} />)}
          </BarChart></ResponsiveContainer></div>
        </Card>
        <Card title="Decision split">
          <div className="h-72"><ResponsiveContainer><PieChart>
            <Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} stroke="#111823">{pie.map((p) => <Cell key={p.name} fill={COLORS[p.name]} />)}</Pie>
            <Tooltip {...ChartTip} /><Legend />
          </PieChart></ResponsiveContainer></div>
        </Card>
      </div>
      <Card title="Most triggered rules">
        <div className="h-64"><ResponsiveContainer><BarChart data={s?.top_rules || []} layout="vertical" margin={{ left: 60 }}>
          <CartesianGrid stroke="#1f2a3a" horizontal={false} /><XAxis type="number" stroke="#8294ad" fontSize={11} allowDecimals={false} /><YAxis type="category" dataKey="rule" stroke="#8294ad" fontSize={11} width={150} />
          <Tooltip {...ChartTip} /><Bar dataKey="count" fill="#5cc8ff" />
        </BarChart></ResponsiveContainer></div>
      </Card>
    </div>
  );
}
