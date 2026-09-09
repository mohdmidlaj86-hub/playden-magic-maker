import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { adminBookings, adminUpdateBooking } from "@/lib/admin-bookings.functions";
import { adminVenues } from "@/lib/admin-venues.functions";

export const Route = createFileRoute("/_authenticated/admin/bookings")({
  component: AdminBookings,
});

const STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;

function AdminBookings() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminBookings);
  const venuesFn = useServerFn(adminVenues);
  const updateFn = useServerFn(adminUpdateBooking);
  const [venueId, setVenueId] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");

  const { data: venues = [] } = useQuery({ queryKey: ["admin-venues"], queryFn: () => venuesFn() });
  const filters: any = {};
  if (venueId) filters.venueId = venueId;
  if (date) filters.date = date;
  if (status) filters.status = status;
  const { data: rows = [], isFetching } = useQuery({
    queryKey: ["admin-bookings", venueId, date, status],
    queryFn: () => listFn({ data: filters }),
  });

  async function setBookingStatus(id: string, next: string) {
    try {
      await updateFn({ data: { id, status: next } });
      toast.success(`Booking marked ${next}`);
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update booking");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <select value={venueId} onChange={(e) => setVenueId(e.target.value)} className="field">
          <option value="">All venues</option>
          {venues.map((v: any) => (
            <option key={v.id} value={v.id}>{v.name}</option>
          ))}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="field">
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {(venueId || date || status) && (
          <button onClick={() => { setVenueId(""); setDate(""); setStatus(""); }} className="text-sm text-muted-2 hover:text-white px-3">
            Clear
          </button>
        )}
      </div>

      {isFetching && <div className="text-muted-2 text-sm">Loading…</div>}

      <div className="grid gap-3">
        {rows.map((b: any) => (
          <div key={b.id} className="card-surface p-4 flex flex-wrap items-center gap-4">
            <div className="min-w-[180px] flex-1">
              <div className="font-display font-semibold">{b.venues?.name ?? "Venue"}</div>
              <div className="text-xs text-muted-2">{b.customer}</div>
            </div>
            <div className="text-sm">
              <div>{b.date}</div>
              <div className="text-muted-2 text-xs">
                {String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)} · {b.duration_hours}h
              </div>
            </div>
            <div className="text-sm">
              <div className="text-g font-semibold">₹{Number(b.total_amount).toLocaleString("en-IN")}</div>
              <div className="text-muted-2 text-xs">paid ₹{Number(b.advance_paid).toLocaleString("en-IN")} · {b.payment_status}</div>
            </div>
            <select
              value={b.booking_status}
              onChange={(e) => setBookingStatus(b.id, e.target.value)}
              className="field"
            >
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        ))}
        {!isFetching && rows.length === 0 && (
          <div className="card-surface p-8 text-center text-muted-2">No bookings match these filters.</div>
        )}
      </div>
    </div>
  );
}
