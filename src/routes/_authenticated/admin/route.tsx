import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyRoles } from "@/lib/roles.functions";
import { ShieldAlert, LayoutDashboard, Building2, CalendarRange, Users, Clock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin — PlayDen" },
      { name: "description", content: "Private PlayDen control room." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/venues", label: "Venues", icon: Building2 },
  { to: "/admin/schedule", label: "Schedule", icon: Clock },
  { to: "/admin/bookings", label: "Bookings", icon: CalendarRange },
  { to: "/admin/users", label: "People", icon: Users },
];

function AdminLayout() {
  const getRolesFn = useServerFn(getMyRoles);
  const { data, isLoading } = useQuery({ queryKey: ["my-roles"], queryFn: () => getRolesFn() });
  const path = useRouterState({ select: (s) => s.location.pathname });

  if (isLoading) {
    return <div className="max-w-7xl mx-auto px-6 py-20 text-muted-2">Checking access…</div>;
  }

  if (!data?.roles?.includes("admin")) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <div className="card-surface p-10">
          <ShieldAlert className="w-12 h-12 mx-auto text-g mb-4" />
          <h1 className="font-display text-3xl font-bold mb-2">Access denied</h1>
          <p className="text-muted-2 mb-6">This area is restricted to PlayDen administrators.</p>
          <Link to="/" className="inline-block px-6 py-3 rounded-xl bg-g text-d0 font-semibold">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-g/15 grid place-items-center text-g">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">Control room</h1>
          <p className="text-muted-2 text-sm">Private admin area · PlayDen</p>
        </div>
      </div>
      <nav className="flex gap-2 overflow-x-auto pb-3 mb-6 border-b border-white/5">
        {NAV.map((n) => {
          const active = n.exact ? path === n.to : path.startsWith(n.to);
          return (
            <Link
              key={n.to}
              to={n.to}
              className={`shrink-0 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${active ? "bg-g text-d0" : "text-muted-2 hover:text-white hover:bg-white/5"}`}
            >
              <n.icon className="w-4 h-4" /> {n.label}
            </Link>
          );
        })}
      </nav>
      <Outlet />
    </div>
  );
}
