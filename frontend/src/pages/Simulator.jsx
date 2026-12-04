import { useState } from "react";
import { api } from "../api";
import usePoll from "../hooks/usePoll";
import { Card, DecisionBadge, RuleChips, ErrorNote } from "../components/ui";

export default function Simulator() {
  const { data: presets, error } = usePoll(() => api.get("/simulate/presets"));
  const [results, setResults] = useState([]);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (payloads) => {
    setBusy(true);
    try { setResults(await api.post("/simulate", { payloads })); } catch (e) { alert(e.message); }
    setBusy(false);
  };
  const scored = results.filter((r) => r.expected);
  const passed = scored.filter((r) => r.expected === r.decision).length;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold text-white">Prompt Injection Simulator</h1>
        <button className="btn" disabled={busy || !presets} onClick={() => run(presets)}>Run all {presets?.length ?? ""} attacks</button></div>
      <ErrorNote error={error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Attack library">
          <ul className="space-y-2">{(presets || []).map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-2 text-sm"><span>{p.name}<span className="block text-xs text-mute">{p.category}</span></span>
              <button className="btn-ghost" disabled={busy} onClick={() => run([p])}>Run</button></li>))}</ul>
          <textarea className="field mt-4 h-24" placeholder="Write your own attack payload" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button className="btn mt-2" disabled={busy || !custom.trim()} onClick={() => run([{ name: "Custom", payload: custom }])}>Test payload</button>
        </Card>
        <Card title={scored.length ? `Results: ${passed}/${scored.length} decided as expected` : "Results"} className="lg:col-span-2">
          {!results.length ? <p className="text-sm text-mute">Run an attack to see how the firewall decides. Attacks go through the real policy engine and are saved to the logs.</p> : (
            <table className="w-full text-left text-sm"><thead className="text-xs text-mute"><tr><th className="pb-2">Attack</th><th>Expected</th><th>Decision</th><th>Rules</th></tr></thead>
              <tbody>{results.map((r, i) => <tr key={i} className="border-t border-edge align-top"><td className="py-2 pr-3">{r.name}<span className="block max-w-xs truncate text-xs text-mute">{r.payload}</span></td>
                <td>{r.expected ? <DecisionBadge decision={r.expected} /> : "–"}</td><td><DecisionBadge decision={r.decision} /></td><td><RuleChips rules={r.rules} /></td></tr>)}</tbody></table>
          )}
        </Card>
      </div>
    </div>
  );
}
