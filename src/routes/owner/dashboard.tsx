import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ownerVenue,
  ownerUpdateVenue,
  ownerAddPhoto,
  ownerSetImages,
  ownerSchedule,
  ownerSetHourBlocked,
  ownerVenueBookings,
  ownerCancelBooking,
} from "@/lib/venue-owner.functions";
import { readOwnerCode, clearOwnerCode } from "@/lib/owner-session";
import {
  Building2, Calendar, Wallet, ImagePlus, Trash2, LogOut, Clock, IndianRupee, Loader2,
} from "lucide-react";

export const Route = createFileRoute("/owner/dashboard")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Venue Dashboard — PlayDen" },
      { name: "description", content: "Manage your turf details, photos, day and night pricing, hourly schedule and bookings on PlayDen." },
      { property: "og:title", content: "Venue Dashboard — PlayDen" },
      { property: "og:description", content: "Your turf, your pricing, your schedule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OwnerDashboard,
});

const HOUR_ORDER = [...Array.from({ length: 18 }, (_, i) => i + 6), ...Array.from({ length: 6 }, (_, i) => i)];
const isNight = (h: number) => h >= 18 || h < 6;
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
const today = () => new Date().toISOString().slice(0, 10);

type Tab = "details" | "photos" | "schedule" | "bookings";

function OwnerDashboard() {
  const nav = useNavigate();
  const [code, setCode] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("details");
  const venueFn = useServerFn(ownerVenue);

  useEffect(() => {
    const c = readOwnerCode();
    if (!c) nav({ to: "/owner", replace: true });
    else setCode(c);
  }, [nav]);

  const { data: venue, isError } = useQuery({
    queryKey: ["owner-venue", code],
    queryFn: () => venueFn({ data: { code: code! } }),
    enabled: !!code,
  });

  useEffect(() => {
    if (isError) { clearOwnerCode(); nav({ to: "/owner", replace: true }); }
  }, [isError, nav]);

  if (!code || !venue) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 flex items-center gap-3 text-muted-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Opening your venue...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <span className="chip chip-gold mb-2">Venue owner</span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">{venue.name}</h1>
          <p className="text-muted-2 text-sm mt-1">{venue.city} · {venue.sport}</p>
        </div>
        <button
          onClick={() => { clearOwnerCode(); nav({ to: "/owner", replace: true }); }}
          className="btn-ghost text-sm py-2 px-3"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-8 border-b border-white/5 pb-3">
        {([
          ["details", "Venue & pricing", Building2],
          ["photos", "Photos", ImagePlus],
          ["schedule", "24-hour schedule", Clock],
          ["bookings", "Bookings", Calendar],
        ] as [Tab, string, any][]).map(([k, label, I]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${tab === k ? "bg-g text-d0" : "text-muted-2 hover:text-white"}`}
          >
            <I className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {tab === "details" && <DetailsTab code={code} venue={venue} />}
      {tab === "photos" && <PhotosTab code={code} venue={venue} />}
      {tab === "schedule" && <ScheduleTab code={code} venue={venue} />}
      {tab === "bookings" && <BookingsTab code={code} />}
    </div>
  );
}

function DetailsTab({ code, venue }: { code: string; venue: any }) {
  const qc = useQueryClient();
  const updateFn = useServerFn(ownerUpdateVenue);
  const [f, setF] = useState({
    name: venue.name ?? "",
    sport: venue.sport ?? "",
    city: venue.city ?? "",
    address: venue.address ?? "",
    description: venue.description ?? "",
    price_per_hour: String(venue.price_per_hour ?? 0),
    night_price_per_hour: venue.night_price_per_hour == null ? "" : String(venue.night_price_per_hour),
    open_time: String(venue.open_time ?? "06:00").slice(0, 5),
    close_time: String(venue.close_time ?? "23:00").slice(0, 5),
    tags: (venue.tags ?? []).join(", "),
    amenities: (venue.amenities ?? []).join(", "),
  });
  const [busy, setBusy] = useState(false);
  const upd = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function save() {
    setBusy(true);
    try {
      await updateFn({
        data: {
          code,
          patch: {
            name: f.name,
            sport: f.sport,
            city: f.city,
            address: f.address,
            description: f.description || null,
            price_per_hour: Number(f.price_per_hour || 0),
            night_price_per_hour: f.night_price_per_hour === "" ? null : Number(f.night_price_per_hour),
            open_time: f.open_time,
            close_time: f.close_time,
            tags: f.tags.split(",").map((s: string) => s.trim()).filter(Boolean),
            amenities: f.amenities.split(",").map((s: string) => s.trim()).filter(Boolean),
          },
        },
      });
      toast.success("Venue updated");
      qc.invalidateQueries({ queryKey: ["owner-venue"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 card-surface p-6 space-y-3">
        <h2 className="font-display text-xl font-bold mb-2">Venue details</h2>
        <input value={f.name} onChange={upd("name")} placeholder="Venue name" className="input-dark" />
        <div className="grid sm:grid-cols-2 gap-3">
          <input value={f.sport} onChange={upd("sport")} placeholder="Sport" className="input-dark" />
          <input value={f.city} onChange={upd("city")} placeholder="Area" className="input-dark" />
        </div>
        <input value={f.address} onChange={upd("address")} placeholder="Full address" className="input-dark" />
        <textarea value={f.description} onChange={upd("description")} rows={3} placeholder="Description" className="input-dark" />
        <div className="grid sm:grid-cols-2 gap-3">
          <input value={f.tags} onChange={upd("tags")} placeholder="Tags e.g. 5v5, Floodlights" className="input-dark" />
          <input value={f.amenities} onChange={upd("amenities")} placeholder="Amenities e.g. Parking, Washroom" className="input-dark" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs text-muted-2">Opens
            <input type="time" value={f.open_time} onChange={upd("open_time")} className="input-dark mt-1" />
          </label>
          <label className="text-xs text-muted-2">Closes
            <input type="time" value={f.close_time} onChange={upd("close_time")} className="input-dark mt-1" />
          </label>
        </div>
        <button onClick={save} disabled={busy} className="btn-primary">{busy ? "Saving..." : "Save changes"}</button>
      </div>

      <div className="card-surface p-6 space-y-4 h-fit">
        <h2 className="font-display text-xl font-bold flex items-center gap-2"><IndianRupee className="w-5 h-5 text-g" /> Pricing</h2>
        <label className="block text-xs uppercase tracking-wider text-muted-2">
          Day price (6 AM – 6 PM)
          <input type="number" min={0} value={f.price_per_hour} onChange={upd("price_per_hour")} className="input-dark mt-1" />
        </label>
        <label className="block text-xs uppercase tracking-wider text-muted-2">
          Night price (6 PM – 6 AM)
          <input type="number" min={0} value={f.night_price_per_hour} onChange={upd("night_price_per_hour")} placeholder="Same as day" className="input-dark mt-1" />
        </label>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl bg-g/15 border border-g/30 p-3">
            <div className="text-[11px] uppercase tracking-wider text-g">Day</div>
            <div className="font-bebas text-3xl">₹{Number(f.price_per_hour || 0)}<span className="text-xs text-muted-2">/hr</span></div>
          </div>
          <div className="rounded-xl bg-g/5 border border-g/15 p-3">
            <div className="text-[11px] uppercase tracking-wider text-muted-2">Night</div>
            <div className="font-bebas text-3xl">₹{Number(f.night_price_per_hour || f.price_per_hour || 0)}<span className="text-xs text-muted-2">/hr</span></div>
          </div>
        </div>
        <button onClick={save} disabled={busy} className="btn-primary w-full justify-center">{busy ? "Saving..." : "Update pricing"}</button>
      </div>
    </div>
  );
}

function PhotosTab({ code, venue }: { code: string; venue: any }) {
  const qc = useQueryClient();
  const addFn = useServerFn(ownerAddPhoto);
  const setFn = useServerFn(ownerSetImages);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const images: string[] = venue.images ?? [];

  async function upload(file: File) {
    if (file.size > 6_000_000) return toast.error("Please choose an image under 6 MB");
    setBusy(true);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(",")[1] ?? "");
        r.onerror = () => rej(new Error("Could not read file"));
        r.readAsDataURL(file);
      });
      await addFn({ data: { code, fileName: file.name, contentType: file.type || "image/jpeg", base64 } });
      toast.success("Photo added");
      qc.invalidateQueries({ queryKey: ["owner-venue"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(url: string) {
    setBusy(true);
    try {
      await setFn({ data: { code, images: images.filter((i) => i !== url) } });
      qc.invalidateQueries({ queryKey: ["owner-venue"] });
    } finally {
      setBusy(false);
    }
  }

  async function makeCover(url: string) {
    setBusy(true);
    try {
      await setFn({ data: { code, images: [url, ...images.filter((i) => i !== url)] } });
      toast.success("Cover photo updated");
      qc.invalidateQueries({ queryKey: ["owner-venue"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="font-display text-xl font-bold">Venue photos</h2>
        <button onClick={() => fileRef.current?.click()} disabled={busy} className="btn-primary text-sm py-2 px-3">
          <ImagePlus className="w-4 h-4" /> {busy ? "Working..." : "Upload photo"}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      </div>
      {images.length === 0 ? (
        <p className="text-muted-2 text-sm">No photos yet. Upload clear photos of the turf, lights and facilities.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((url, i) => (
            <div key={url} className="group relative overflow-hidden rounded-xl border border-white/10">
              <img src={url} alt={`${venue.name} photo ${i + 1}`} className="w-full h-40 object-cover transition group-hover:scale-105" />
              {i === 0 && <span className="chip absolute top-2 left-2">Cover</span>}
              <div className="absolute inset-x-0 bottom-0 flex gap-2 p-2 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition">
                {i !== 0 && <button onClick={() => makeCover(url)} className="btn-ghost text-xs py-1 px-2">Make cover</button>}
                <button onClick={() => remove(url)} className="btn-ghost text-xs py-1 px-2 ml-auto"><Trash2 className="w-3 h-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ScheduleTab({ code, venue }: { code: string; venue: any }) {
  const qc = useQueryClient();
  const scheduleFn = useServerFn(ownerSchedule);
  const blockFn = useServerFn(ownerSetHourBlocked);
  const [date, setDate] = useState(today());
  const { data } = useQuery({
    queryKey: ["owner-schedule", code, date],
    queryFn: () => scheduleFn({ data: { code, date } }),
  });

  const slotByHour = useMemo(() => {
    const m = new Map<number, any>();
    for (const s of data?.slots ?? []) m.set(Number(String(s.start_time).slice(0, 2)), s);
    return m;
  }, [data]);

  const bookedHours = useMemo(() => {
    const set = new Set<number>();
    for (const b of data?.bookings ?? []) {
      const start = Number(String(b.start_time).slice(0, 2));
      for (let i = 0; i < Number(b.duration_hours ?? 1); i++) set.add((start + i) % 24);
    }
    return set;
  }, [data]);

  async function toggle(h: number) {
    const slot = slotByHour.get(h);
    if (slot?.is_booked || bookedHours.has(h)) return;
    try {
      await blockFn({ data: { code, date, hour: h, blocked: !slot?.blocked } });
      qc.invalidateQueries({ queryKey: ["owner-schedule", code, date] });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update that hour");
    }
  }

  const night = venue.night_price_per_hour ?? venue.price_per_hour;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-xs uppercase tracking-wider text-muted-2">
          Date
          <input type="date" value={date} min={today()} onChange={(e) => setDate(e.target.value)} className="input-dark mt-1" />
        </label>
        <div className="flex gap-3 text-xs text-muted-2">
          <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-g/25 border border-g/40 inline-block" /> Day hour</span>
          <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-g/10 border border-g/20 inline-block" /> Night hour</span>
          <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-red/30 border border-red/50 inline-block" /> Booked / blocked</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-2">Day price</div>
          <div className="font-bebas text-3xl text-g">₹{venue.price_per_hour}<span className="text-xs text-muted-2">/hr</span></div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-2">Night price</div>
          <div className="font-bebas text-3xl text-g">₹{night}<span className="text-xs text-muted-2">/hr</span></div>
        </div>
      </div>

      <div className="card-surface p-5">
        <h2 className="font-display text-xl font-bold mb-4">24-hour schedule</h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {HOUR_ORDER.map((h) => {
            const slot = slotByHour.get(h);
            const booked = slot?.is_booked || bookedHours.has(h);
            const blocked = !!slot?.blocked;
            const base = isNight(h)
              ? "bg-g/10 border-g/20 hover:border-g/60"
              : "bg-g/25 border-g/40 hover:border-g";
            return (
              <button
                key={h}
                onClick={() => toggle(h)}
                disabled={booked}
                className={`rounded-xl border px-2 py-3 text-sm font-semibold transition ${
                  booked
                    ? "bg-red/25 border-red/50 text-muted-2 cursor-not-allowed"
                    : blocked
                      ? "bg-red/15 border-red/40 text-red"
                      : base
                }`}
              >
                {hourLabel(h)}
                <span className="block text-[10px] font-normal text-muted-2 mt-0.5">
                  {booked ? "Booked" : blocked ? "Blocked" : isNight(h) ? "Night" : "Day"}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-2 mt-4">Tap any free hour to block it (for maintenance or private use). Tap again to open it back up.</p>
      </div>
    </div>
  );
}

function BookingsTab({ code }: { code: string }) {
  const qc = useQueryClient();
  const listFn = useServerFn(ownerVenueBookings);
  const cancelFn = useServerFn(ownerCancelBooking);
  const [status, setStatus] = useState<"" | "pending" | "confirmed" | "cancelled" | "completed">("");
  const { data } = useQuery({
    queryKey: ["owner-bookings", code, status],
    queryFn: () => listFn({ data: { code, ...(status ? { status } : {}) } }),
  });
  const rows = data?.bookings ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="card-surface p-5"><div className="text-xs uppercase tracking-wider text-muted-2 flex items-center gap-2"><Calendar className="w-4 h-4" /> Bookings</div><div className="font-bebas text-4xl text-g mt-1">{data?.stats.total ?? 0}</div></div>
        <div className="card-surface p-5"><div className="text-xs uppercase tracking-wider text-muted-2 flex items-center gap-2"><Building2 className="w-4 h-4" /> Confirmed</div><div className="font-bebas text-4xl text-g mt-1">{data?.stats.confirmed ?? 0}</div></div>
        <div className="card-surface p-5"><div className="text-xs uppercase tracking-wider text-muted-2 flex items-center gap-2"><Wallet className="w-4 h-4" /> Collected</div><div className="font-bebas text-4xl text-g mt-1">₹{data?.stats.revenue ?? 0}</div></div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["", "pending", "confirmed", "completed", "cancelled"] as const).map((s) => (
          <button key={s || "all"} onClick={() => setStatus(s)} className={`chip capitalize ${status === s ? "" : "chip-muted"}`}>{s || "All"}</button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card-surface p-8 text-center text-muted-2">No bookings to show.</div>
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-d2 text-muted-2 text-xs uppercase tracking-wider">
              <tr><th className="text-left p-3">Date</th><th className="text-left p-3">Time</th><th className="text-left p-3">Player</th><th className="text-left p-3">Status</th><th className="text-right p-3">Amount</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((b: any) => (
                <tr key={b.id} className="border-t border-white/5">
                  <td className="p-3">{b.date}</td>
                  <td className="p-3">{String(b.start_time).slice(0, 5)}–{String(b.end_time).slice(0, 5)}</td>
                  <td className="p-3">{b.customer}</td>
                  <td className="p-3 capitalize">{b.booking_status}</td>
                  <td className="p-3 text-right font-semibold text-g">₹{b.total_amount}</td>
                  <td className="p-3 text-right">
                    {b.booking_status !== "cancelled" && (
                      <button
                        onClick={async () => {
                          const reason = prompt("Reason for cancelling? (optional)") ?? undefined;
                          try {
                            await cancelFn({ data: { code, bookingId: b.id, reason } });
                            toast.success("Booking cancelled");
                            qc.invalidateQueries({ queryKey: ["owner-bookings"] });
                          } catch (e: any) {
                            toast.error(e?.message ?? "Could not cancel");
                          }
                        }}
                        className="text-xs text-red hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
