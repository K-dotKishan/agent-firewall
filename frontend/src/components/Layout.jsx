import { NavLink, Outlet } from "react-router-dom";
const NAV = [["/", "Dashboard"], ["/playground", "Agent Playground"], ["/simulator", "Attack Simulator"], ["/monitor", "Firewall Monitor"], ["/assessment", "Assessment Protection"], ["/logs", "Logs & Analytics"], ["/ml", "ML Classifier"]];
export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-edge bg-panel md:w-60 md:border-b-0 md:border-r">
        <div className="px-5 py-5"><p className="text-lg font-semibold text-white">Agent Firewall</p><p className="text-xs text-mute">Every prompt, tool call and reply is checked server-side</p></div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `whitespace-nowrap rounded-md px-3 py-2 text-sm ${isActive ? "bg-accent/15 text-accent" : "text-mute hover:text-white"}`}>{label}</NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-5 md:p-8"><Outlet /></main>
    </div>
  );
}
