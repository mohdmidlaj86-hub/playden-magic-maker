import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { adminVenues, adminVenueSchedule, adminSetHourBlocked } from "@/lib/admin-venues.functions";

export const Route = createFileRoute("/_authenticated/admin/schedule")({
  component: AdminSchedule,
});

const HOUR_ORDER = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5];
const isNight = (h: number) => h >= 18 || h < 6;
const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
const today = () => new Date().toISOString().slice(0, 10);

function AdminSchedule() {
  const qc = useQueryClient();
  const venuesFn = useServerFn(adminVenues);
  const scheduleFn = useServerFn(adminVenueSchedule);
  const blockFn = useServerFn(adminSetHourBlocked);
  const { data: venues = [] } = useQuery({ queryKey: ["admin-venues"], queryFn: () => venuesFn() });
  const [venueId, setVenueId] = useState("");
  const [date, setDate] = useState(today());
  const venue = venues.find((v: any) => v.id === venueId);

  const { data } = useQuery({
    queryKey: ["admin-schedule", venueId, date],
    queryFn: () => scheduleFn({ data: { venueId, date } }),
    enabled: !!venueId,
  });

  const slotByHour = new Map<number, any>();
  for (const s of data?.slots ?? []) slotByHour.set(Number(String(s.start_time).slice(0, 2)), s);
  const bookedHours = new Set<number>();
  for (const b of data?.bookings ?? []) {
    const start = Number(String(b.start_time).slice(0, 2));
    for (let i = 0; i < Number(b.duration_hours ?? 1); i++) bookedHours.add((start + i) % 24);
  }

  async function toggleHour(h: number) {
    const slot = slotByHour.get(h);
    if (slot?.is_booked || bookedHours.has(h)) return;
    try {
      await blockFn({ data: { venueId, date, hour: h, blocked: !slot?.blocked } });
      qc.invalidateQueries({ queryKey: ["admin-schedule", venueId, date] });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update hour");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <select value={venueId} onChange={(e) => setVenueId(e.target.value)} className="field min-w-[220px]">
          <option value="">Choose a venue…</option>
          {venues.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field" />
      </div>

      {!venueId ? (
        <div className="card-surface p-10 text-center text-muted-2">Pick a venue to see its 24-hour schedule.</div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="card-surface p-4">
              <div className="text-[11px] uppercase tracking-widest text-muted-2">Day price (6 AM–6 PM)</div>
              <div className="font-bebas text-3xl text-g">₹{Number(venue?.price_per_hour ?? 0).toLocaleString("en-IN")}/hr</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] uppercase tracking-widest text-muted-2">Night price (6 PM–6 AM)</div>
              <div className="font-bebas text-3xl text-g">
                ₹{Number(venue?.night_price_per_hour ?? venue?.price_per_hour ?? 0).toLocaleString("en-IN")}/hr
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {HOUR_ORDER.map((h) => {
              const slot = slotByHour.get(h);
              const booked = slot?.is_booked || bookedHours.has(h);
              const blocked = !!slot?.blocked;
              const night = isNight(h);
              const base = night ? "bg-[#04241a] border-[#0c7a4b]" : "bg-[#0f3a2a] border-[#1aa96b]";
              return (
                <button
                  key={h}
                  onClick={() => toggleHour(h)}
                  disabled={booked}
                  className={`rounded-xl border py-3 text-sm font-semibold transition ${
                    booked
                      ? "bg-white/5 border-white/10 text-muted-2 cursor-not-allowed line-through"
                      : blocked
                        ? "bg-[#3a1414] border-[#a33] text-red-300"
                        : `${base} text-white hover:brightness-125`
                  }`}
                >
                  {label(h)}
                  <span className="block text-[10px] font-normal opacity-70">
                    {booked ? "booked" : blocked ? "blocked" : night ? "night" : "day"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-2">Tap any free hour to block or unblock it. Booked hours cannot be changed here — cancel the booking first.</p>
        </>
      )}
    </div>
  );
}
