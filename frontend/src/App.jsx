import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Playground from "./pages/Playground";
import Simulator from "./pages/Simulator";
import Monitor from "./pages/Monitor";
import Assessment from "./pages/Assessment";
import Logs from "./pages/Logs";
import MLClassifier from "./pages/MLClassifier";
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/playground" element={<Playground />} />
        <Route path="/simulator" element={<Simulator />} />
        <Route path="/monitor" element={<Monitor />} />
        <Route path="/assessment" element={<Assessment />} />
        <Route path="/logs" element={<Logs />} />
        <Route path="/ml" element={<MLClassifier />} />
      </Route>
    </Routes>
  );
}
