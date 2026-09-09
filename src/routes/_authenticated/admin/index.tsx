import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminOverview } from "@/lib/admin-bookings.functions";
import { Users, Building2, CalendarRange, Wallet, UserCheck, Clock3 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminOverview,
});

function Stat({ icon: I, label, value, hint }: any) {
  return (
    <div className="card-surface p-5">
      <div className="flex items-center gap-2 text-muted-2 text-[11px] uppercase tracking-widest">
        <I className="w-4 h-4" /> {label}
      </div>
      <div className="font-bebas text-4xl text-g mt-1 leading-none">{value}</div>
      {hint ? <div className="text-xs text-muted-2 mt-1">{hint}</div> : null}
    </div>
  );
}

function AdminOverview() {
  const fn = useServerFn(adminOverview);
  const { data } = useQuery({ queryKey: ["admin-overview"], queryFn: () => fn() });
  if (!data) return <div className="text-muted-2">Loading…</div>;
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Stat icon={Users} label="Players" value={data.players} />
        <Stat icon={UserCheck} label="Turf owners" value={data.owners} />
        <Stat icon={Building2} label="Venues" value={data.venues} hint={`${data.pendingVenues} awaiting approval`} />
        <Stat icon={CalendarRange} label="Bookings" value={data.bookings} />
        <Stat icon={Wallet} label="Collected" value={`₹${data.revenue.toLocaleString("en-IN")}`} />
        <Stat icon={Clock3} label="Recent" value={data.recentBookings.length} hint="latest bookings" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-surface p-5">
          <h2 className="font-display text-xl font-bold mb-4">Recent bookings</h2>
          {data.recentBookings.length === 0 ? (
            <p className="text-muted-2 text-sm">Nothing yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.recentBookings.map((b: any) => (
                <li key={b.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{b.venues?.name ?? "Venue"}</div>
                    <div className="text-muted-2 text-xs">
                      {b.date} · {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-g font-semibold">₹{Number(b.total_amount).toLocaleString("en-IN")}</div>
                    <div className="text-[11px] text-muted-2 capitalize">{b.booking_status}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface p-5">
          <h2 className="font-display text-xl font-bold mb-4">New members</h2>
          {data.recentUsers.length === 0 ? (
            <p className="text-muted-2 text-sm">Nothing yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.recentUsers.map((u: any) => (
                <li key={u.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{u.full_name || "Player"}</span>
                  <span className="text-muted-2 text-xs">{new Date(u.created_at).toLocaleDateString("en-IN")}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
