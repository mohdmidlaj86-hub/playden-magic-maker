import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { getMyRoles, updateProfile, requestOwnerRole } from "@/lib/roles.functions";
import { myBookings, cancelBooking, myPayments } from "@/lib/bookings.functions";
import { myVenues, createVenue, generateSlotsForVenue, ownerBookings, ownerStats } from "@/lib/owner.functions";
import { adminListVenues, adminSetVenueStatus, adminStats } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Calendar, Wallet, Building2, User, ShieldCheck, Plus, X, CheckCircle2, XCircle, ClipboardCheck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
    { title: "Dashboard — PlayDen" },
    { name: "description", content: "Manage your PlayDen bookings, venues, and profile." },
    { property: "og:title", content: "PlayDen Dashboard" },
    { property: "og:description", content: "Your PlayDen home." },
  ] }),
  component: Dashboard,
});

type Tab = "customer" | "owner" | "admin" | "profile";

function Dashboard() {
  const getRolesFn = useServerFn(getMyRoles);
  const { data: me } = useQuery({ queryKey: ["my-roles"], queryFn: () => getRolesFn() });
  const [tab, setTab] = useState<Tab>("customer");
  if (!me) return <div className="max-w-7xl mx-auto px-6 py-10 text-muted-2">Loading...</div>;
  const roles = me.roles;
  const isOwner = roles.includes("owner");
  const isAdmin = roles.includes("admin");
  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <h1 className="font-display text-4xl font-bold mb-2">Hi, {me.profile.full_name || "there"} 👋</h1>
      <p className="text-muted-2 mb-6">{roles.length ? `You are signed in as ${roles.join(", ")}` : "Signed in"}</p>
      <div className="flex flex-wrap gap-2 mb-8 border-b border-white/5 pb-3">
        <TabBtn active={tab==="customer"} onClick={() => setTab("customer")}><Calendar className="w-4 h-4" /> Bookings</TabBtn>
        <TabBtn active={tab==="owner"} onClick={() => setTab("owner")}><Building2 className="w-4 h-4" /> {isOwner ? "My venues" : "Become owner"}</TabBtn>
        {isAdmin && <TabBtn active={tab==="admin"} onClick={() => setTab("admin")}><ShieldCheck className="w-4 h-4" /> Admin</TabBtn>}
        <TabBtn active={tab==="profile"} onClick={() => setTab("profile")}><User className="w-4 h-4" /> Profile</TabBtn>
      </div>
      {tab === "customer" && <CustomerView />}
      {tab === "owner" && (me.isActive === false ? <DisabledNotice /> : isOwner ? <OwnerView /> : <RequestOwner />)}
      {tab === "admin" && isAdmin && <AdminView />}
      {tab === "profile" && <ProfileView me={me} />}
    </div>
  );
}

function DisabledNotice() {
  return (
    <div className="card p-8 text-center">
      <ShieldCheck className="w-8 h-8 mx-auto mb-3 text-gold" />
      <h2 className="font-display text-2xl font-bold mb-2">Access paused</h2>
      <p className="text-muted-2">
        Your turf owner access has been paused by the PlayDen team. Please contact support at
        midlu007ksd@gmail.com to restore it.
      </p>
    </div>
  );
}


function TabBtn({ children, active, onClick }: any) {
  return <button onClick={onClick} className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${active ? "bg-g text-d0" : "text-muted-2 hover:text-white"}`}>{children}</button>;
}

function StatCard({ i: I, l, v }: { i: any; l: string; v: any }) {
  return <div className="card-surface p-5"><div className="flex items-center gap-2 text-muted-2 text-xs uppercase tracking-wider"><I className="w-4 h-4" /> {l}</div><div className="font-bebas text-4xl text-g mt-1">{v}</div></div>;
}

function CustomerView() {
  const qc = useQueryClient();
  const myBookingsFn = useServerFn(myBookings);
  const myPaymentsFn = useServerFn(myPayments);
  const cancelFn = useServerFn(cancelBooking);
  const { data: bookings = [] } = useQuery({ queryKey: ["my-bookings"], queryFn: () => myBookingsFn() });
  const { data: payments = [] } = useQuery({ queryKey: ["my-payments"], queryFn: () => myPaymentsFn() });
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <StatCard i={Calendar} l="Total bookings" v={bookings.length} />
        <StatCard i={CheckCircle2} l="Confirmed" v={bookings.filter((b:any) => b.booking_status === "confirmed").length} />
        <StatCard i={Wallet} l="Spent" v={`₹${payments.reduce((s:number,p:any)=>s+Number(p.amount||0),0)}`} />
      </div>
      <section>
        <h2 className="font-display text-2xl font-bold mb-4">My bookings</h2>
        {bookings.length === 0 ? <div className="card-surface p-8 text-center text-muted-2">No bookings yet.</div> : (
          <div className="grid gap-3">
            {bookings.map((b: any) => (
              <div key={b.id} className="card-surface p-4 flex items-center gap-4">
                <img src={b.venues?.images?.[0]} className="w-20 h-20 object-cover rounded-lg" alt="" />
                <div className="flex-1">
                  <div className="font-display font-semibold">{b.venues?.name}</div>
                  <div className="text-xs text-muted-2">{b.venues?.city} · {b.venues?.sport}</div>
                  <div className="text-xs text-muted-2 mt-1">{b.date} · {String(b.start_time).slice(0,5)}–{String(b.end_time).slice(0,5)}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-g">₹{b.total_amount}</div>
                  <div className="text-xs text-muted-2 capitalize">{b.booking_status}</div>
                  {(b.booking_status === "confirmed" || b.booking_status === "pending") && <button onClick={async () => { const r = prompt("Reason for cancellation? (optional)") ?? undefined; await cancelFn({ data: { bookingId: b.id, reason: r } }); toast.success("Booking cancelled"); qc.invalidateQueries(); }} className="text-xs text-red hover:underline mt-1">Cancel</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold mb-4">Payment history</h2>
        {payments.length === 0 ? <div className="text-muted-2 text-sm">No payments yet.</div> : (
          <div className="card-surface overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-d2 text-muted-2 text-xs uppercase tracking-wider"><tr><th className="text-left p-3">Date</th><th className="text-left p-3">Venue</th><th className="text-left p-3">Method</th><th className="text-right p-3">Amount</th></tr></thead>
              <tbody>{payments.map((p:any) => (<tr key={p.id} className="border-t border-white/5"><td className="p-3">{new Date(p.created_at).toLocaleDateString()}</td><td className="p-3">{p.bookings?.venues?.name ?? "-"}</td><td className="p-3">{p.method}</td><td className="p-3 text-right text-g font-semibold">₹{p.amount}</td></tr>))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function RequestOwner() {
  const req = useServerFn(requestOwnerRole);
  const qc = useQueryClient();
  return (
    <div className="card-surface p-8 text-center max-w-xl mx-auto">
      <Building2 className="w-12 h-12 text-g mx-auto mb-3" />
      <h3 className="font-display text-2xl font-bold mb-2">Become a venue owner</h3>
      <p className="text-muted-2 mb-6">Enable owner mode to list venues and manage bookings.</p>
      <button onClick={async () => { await req(); toast.success("Owner mode enabled"); qc.invalidateQueries({ queryKey: ["my-roles"] }); }} className="btn-primary">Enable owner mode</button>
    </div>
  );
}

function OwnerView() {
  const qc = useQueryClient();
  const myVenuesFn = useServerFn(myVenues);
  const ownerBookingsFn = useServerFn(ownerBookings);
  const ownerStatsFn = useServerFn(ownerStats);
  const createVenueFn = useServerFn(createVenue);
  const generateSlotsFn = useServerFn(generateSlotsForVenue);
  const { data: venues = [] } = useQuery({ queryKey: ["my-venues"], queryFn: () => myVenuesFn() });
  const { data: bookings = [] } = useQuery({ queryKey: ["owner-bookings"], queryFn: () => ownerBookingsFn() });
  const { data: stats } = useQuery({ queryKey: ["owner-stats"], queryFn: () => ownerStatsFn() });
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard i={Building2} l="Venues" v={stats?.venues ?? 0} />
        <StatCard i={Calendar} l="Bookings" v={stats?.bookings ?? 0} />
        <StatCard i={Wallet} l="Revenue" v={`₹${stats?.revenue ?? 0}`} />
      </div>
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-bold">My venues</h2>
          <button onClick={() => setOpen(true)} className="btn-primary text-sm py-2 px-3"><Plus className="w-4 h-4" /> Add venue</button>
        </div>
        {venues.length === 0 ? <div className="card-surface p-8 text-center text-muted-2">No venues yet.</div> : (
          <div className="grid gap-3">
            {venues.map((v: any) => (
              <div key={v.id} className="card-surface p-4 flex items-center gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="font-display font-semibold">{v.name}</div>
                  <div className="text-xs text-muted-2">{v.city} · {v.sport} · ₹{v.price_per_hour}/hr</div>
                </div>
                <span className={`chip ${v.status === "approved" ? "" : v.status === "pending" ? "chip-gold" : "chip-muted"}`}>{v.status}</span>
                <button onClick={async () => { const r = await generateSlotsFn({ data: { venueId: v.id, days: 14 } }); toast.success(`Slots ready (${r.inserted})`); }} className="btn-ghost text-xs py-2 px-3">Generate slots</button>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold mb-4">Incoming bookings</h2>
        {bookings.length === 0 ? <div className="text-muted-2 text-sm">No bookings yet.</div> : (
          <div className="card-surface overflow-hidden">
            <table className="w-full text-sm"><thead className="bg-d2 text-muted-2 text-xs uppercase tracking-wider"><tr><th className="text-left p-3">Date</th><th className="text-left p-3">Venue</th><th className="text-left p-3">Time</th><th className="text-left p-3">Status</th><th className="text-right p-3">Amount</th></tr></thead>
              <tbody>{bookings.map((b:any) => (<tr key={b.id} className="border-t border-white/5"><td className="p-3">{b.date}</td><td className="p-3">{b.venues?.name}</td><td className="p-3">{String(b.start_time).slice(0,5)}–{String(b.end_time).slice(0,5)}</td><td className="p-3 capitalize">{b.booking_status}</td><td className="p-3 text-right font-semibold text-g">₹{b.total_amount}</td></tr>))}</tbody>
            </table>
          </div>
        )}
      </section>
      {open && <CreateVenueModal onClose={() => setOpen(false)} onDone={() => { setOpen(false); qc.invalidateQueries({ queryKey: ["my-venues"] }); qc.invalidateQueries({ queryKey: ["owner-stats"] }); }} createFn={createVenueFn} />}
    </div>
  );
}

function CreateVenueModal({ onClose, onDone, createFn }: any) {
  const [f, setF] = useState({ name: "", sport: "Football", city: "Kasaragod", address: "", description: "", price_per_hour: 800, images: "", tags: "", amenities: "", latitude: "", longitude: "" });
  const [busy, setBusy] = useState(false);
  const upd = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); try {
        await createFn({ data: {
          name: f.name, sport: f.sport, city: f.city, address: f.address, description: f.description,
          price_per_hour: Number(f.price_per_hour),
          images: f.images.split(",").map((s: string) => s.trim()).filter(Boolean),
          tags: f.tags.split(",").map((s: string) => s.trim()).filter(Boolean),
          amenities: f.amenities.split(",").map((s: string) => s.trim()).filter(Boolean),
          latitude: f.latitude ? Number(f.latitude) : undefined,
          longitude: f.longitude ? Number(f.longitude) : undefined,
        }});
        toast.success("Venue submitted for approval"); onDone();
      } catch (err: any) { toast.error(err.message); } finally { setBusy(false); } }}
        className="card-surface p-6 w-full max-w-2xl max-h-[85vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4"><h3 className="font-display text-xl font-semibold">Add venue</h3><button type="button" onClick={onClose}><X className="w-5 h-5" /></button></div>
        <div className="grid gap-3">
          <input required maxLength={120} value={f.name} onChange={upd("name")} placeholder="Venue name" className="input-dark" />
          <div className="grid grid-cols-2 gap-3">
            <select value={f.sport} onChange={upd("sport")} className="input-dark">{["Cricket","Football","Badminton","Tennis","Basketball"].map(s => <option key={s}>{s}</option>)}</select>
            <input value={f.city} onChange={upd("city")} placeholder="Area (e.g. Uppala)" required className="input-dark" />
          </div>
          <input value={f.address} onChange={upd("address")} required placeholder="Full address" className="input-dark" />
          <div className="grid grid-cols-2 gap-3">
            <input value={f.latitude} onChange={upd("latitude")} placeholder="Latitude (e.g. 12.5010)" className="input-dark" />
            <input value={f.longitude} onChange={upd("longitude")} placeholder="Longitude (e.g. 74.9890)" className="input-dark" />
          </div>
          <p className="text-xs text-muted-2 -mt-1">Tip: right-click your turf on Google Maps → click coordinates to copy.</p>
          <textarea value={f.description} onChange={upd("description")} placeholder="Description" rows={3} className="input-dark" />
          <input type="number" value={f.price_per_hour} onChange={upd("price_per_hour")} min={0} placeholder="Price per hour (INR)" required className="input-dark" />
          <input value={f.images} onChange={upd("images")} placeholder="Image URLs (comma-separated, up to 6)" className="input-dark" />
          <input value={f.tags} onChange={upd("tags")} placeholder="Tags e.g. 5v5, Floodlights" className="input-dark" />
          <input value={f.amenities} onChange={upd("amenities")} placeholder="Amenities e.g. Parking, Washroom" className="input-dark" />
          <button disabled={busy} className="btn-primary w-full">{busy ? "Submitting..." : "Submit for approval"}</button>
        </div>
      </form>
    </div>
  );
}

function AdminView() {
  const qc = useQueryClient();
  const adminListFn = useServerFn(adminListVenues);
  const adminStatusFn = useServerFn(adminSetVenueStatus);
  const adminStatsFn = useServerFn(adminStats);
  const { data: venues = [] } = useQuery({ queryKey: ["admin-venues"], queryFn: () => adminListFn() });
  const { data: stats } = useQuery({ queryKey: ["admin-stats"], queryFn: () => adminStatsFn() });
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard i={Building2} l="Venues" v={stats?.venues ?? 0} />
        <StatCard i={Calendar} l="Bookings" v={stats?.bookings ?? 0} />
        <StatCard i={User} l="Users" v={stats?.users ?? 0} />
        <StatCard i={Wallet} l="Revenue" v={`₹${stats?.revenue ?? 0}`} />
      </div>
      <section>
        <h2 className="font-display text-2xl font-bold mb-4 flex items-center gap-2"><ClipboardCheck className="w-6 h-6 text-g" /> Venue approvals</h2>
        <div className="grid gap-3">
          {venues.map((v: any) => (
            <div key={v.id} className="card-surface p-4 flex items-center gap-2 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="font-display font-semibold">{v.name}</div>
                <div className="text-xs text-muted-2">{v.city} · {v.sport} · ₹{v.price_per_hour}/hr</div>
              </div>
              <span className={`chip ${v.status === "approved" ? "" : v.status === "pending" ? "chip-gold" : "chip-muted"}`}>{v.status}</span>
              {v.status !== "approved" && <button onClick={async () => { await adminStatusFn({ data: { id: v.id, status: "approved" } }); toast.success("Approved"); qc.invalidateQueries(); }} className="btn-primary text-xs py-2 px-3"><CheckCircle2 className="w-3 h-3" /> Approve</button>}
              {v.status !== "rejected" && <button onClick={async () => { await adminStatusFn({ data: { id: v.id, status: "rejected" } }); toast.success("Rejected"); qc.invalidateQueries(); }} className="btn-ghost text-xs py-2 px-3"><XCircle className="w-3 h-3" /> Reject</button>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ProfileView({ me }: any) {
  const qc = useQueryClient();
  const updFn = useServerFn(updateProfile);
  const [name, setName] = useState(me.profile.full_name ?? "");
  const [phone, setPhone] = useState(me.profile.phone ?? "");
  return (
    <div className="max-w-xl space-y-6">
      <div className="card-surface p-6">
        <h3 className="font-display text-xl font-bold mb-4">Your profile</h3>
        <div className="space-y-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" maxLength={100} className="input-dark" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" maxLength={20} className="input-dark" />
          <button onClick={async () => { await updFn({ data: { full_name: name, phone } }); toast.success("Saved"); qc.invalidateQueries({ queryKey: ["my-roles"] }); }} className="btn-primary">Save changes</button>
        </div>
      </div>
    </div>
  );
}