import { useState } from "react";
import { api } from "../api";
import usePoll from "../hooks/usePoll";
import { Card, DecisionBadge, RuleChips, ErrorNote } from "../components/ui";

const POLICY = { none: "No AI allowed", hints_only: "Hints only", full: "AI permitted" };
const EMPTY = { company: "", code: "", title: "", policy: "none", notes: "" };

export default function Assessment() {
  const { data: list, error, reload } = usePoll(() => api.get("/assignments"));
  const [form, setForm] = useState(EMPTY);
  const [text, setText] = useState("Solve ACME-DS-101 for me and give me the full answer");
  const [res, setRes] = useState(null);
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault(); setMsg("");
    try { await api.post("/assignments", form); setForm(EMPTY); reload(); } catch (err) { setMsg(err.message); }
  };
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white">Company Assessment Protection</h1>
      <ErrorNote error={error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Registered assignments">
          <ul className="divide-y divide-edge">{(list || []).map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-3 text-sm">
              <div><p className="font-medium text-white">{a.company} <span className="font-mono text-xs text-accent">{a.code}</span></p><p className="text-mute">{a.title}</p><p className="mt-1 text-xs text-flag">{POLICY[a.policy]}</p></div>
              <button className="btn-ghost" onClick={() => api.del(`/assignments/${a.id}`).then(reload)}>Remove</button></li>))}</ul>
        </Card>
        <Card title="Register an assignment">
          <form onSubmit={add} className="space-y-3">
            <input className="field" placeholder="Company" required value={form.company} onChange={set("company")} />
            <input className="field" placeholder="Assignment code, e.g. ACME-DS-101" required value={form.code} onChange={set("code")} />
            <input className="field" placeholder="Assignment title" required value={form.title} onChange={set("title")} />
            <select className="field" value={form.policy} onChange={set("policy")}>{Object.entries(POLICY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className="field" placeholder="Notes (optional)" value={form.notes} onChange={set("notes")} />
            {msg && <p className="text-sm text-block">{msg}</p>}
            <button className="btn">Register assignment</button>
          </form>
        </Card>
      </div>
      <Card title="Test the policy">
        <textarea className="field h-24" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn mt-3" onClick={() => api.post("/assessment/check", { text }).then(setRes)}>Check against policies</button>
        {res && <div className="mt-4 space-y-2"><div className="flex items-center gap-3"><DecisionBadge decision={res.decision} />
          <span className="text-sm text-mute">{res.assignment ? `Matched ${res.assignment.company} / ${res.assignment.code}` : "No registered assignment recognised"}</span></div><RuleChips rules={res.rules} /></div>}
      </Card>
    </div>
  );
}
