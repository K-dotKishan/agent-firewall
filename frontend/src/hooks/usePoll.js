import { useEffect, useState, useCallback } from "react";
export default function usePoll(fn, ms = 0, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => fn().then((d) => { setData(d); setError(""); }).catch((e) => setError(e.message)), deps); // eslint-disable-line
  useEffect(() => { load(); if (!ms) return; const t = setInterval(load, ms); return () => clearInterval(t); }, [load, ms]);
  return { data, error, reload: load };
}
