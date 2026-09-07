import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { getVenue, listSlots } from "@/lib/venues.functions";
import { createBooking, confirmBooking } from "@/lib/bookings.functions";
import { createRazorpayOrder, verifyRazorpayPayment } from "@/lib/razorpay.functions";
import { submitReview } from "@/lib/reviews.functions";
import { supabase } from "@/integrations/supabase/client";
import { Star, MapPin, CheckCircle2, X, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/venues/$id")({
  head: ({ params }) => ({ meta: [
    { title: `Venue — PlayDen` },
    { name: "description", content: `Book this venue on PlayDen. See slots, ratings, and amenities.` },
    { property: "og:title", content: `PlayDen venue #${params.id.slice(0, 6)}` },
    { property: "og:description", content: `Book this venue instantly.` },
  ] }),
  component: VenuePage,
});

const HOUR_ORDER = [6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,0,1,2,3,4,5];
const isNight = (h: number) => h >= 18 || h < 6;
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

function VenuePage() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedHours, setSelectedHours] = useState<number[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [session, setSession] = useState<{ userId: string } | null>(null);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session ? { userId: data.session.user.id } : null)); }, []);

  const { data } = useQuery({ queryKey: ["venue", id], queryFn: () => getVenue({ data: { id } }) });
  const { data: slots = [] } = useQuery({ queryKey: ["slots", id, selectedDate], queryFn: () => listSlots({ data: { venueId: id, date: selectedDate } }) });

  const createBookingFn = useServerFn(createBooking);
  const confirmBookingFn = useServerFn(confirmBooking);
  const createOrderFn = useServerFn(createRazorpayOrder);
  const verifyFn = useServerFn(verifyRazorpayPayment);
  const submitReviewFn = useServerFn(submitReview);

  const bookMut = useMutation({
    mutationFn: async () => {
      if (!session) { nav({ to: "/auth", search: { mode: "login", next: `/venues/${id}` } }); throw new Error("Please sign in"); }
      const booking = await createBookingFn({ data: { venueId: id, date: selectedDate, hours: selectedHours } });
      const bookedSlotIds = booking.slotIds;
      const order = await createOrderFn({ data: { bookingId: booking.bookingId } });
      if (order.mock || !order.keyId || !order.orderId) {
        await confirmBookingFn({ data: { bookingId: booking.bookingId, slotIds: bookedSlotIds, paymentMethod: "test" } });
        return { ok: true, mock: true };
      }
      return new Promise<{ ok: true; mock?: boolean }>((resolve, reject) => {
        const rz = (window as any).Razorpay;
        if (!rz) return reject(new Error("Razorpay not loaded"));
        const rzp = new rz({
          key: order.keyId, amount: order.amount, currency: "INR", name: "PlayDen",
          description: `Booking ${booking.bookingId.slice(0, 8)}`, order_id: order.orderId,
          handler: async (r: any) => {
            await verifyFn({ data: {
              bookingId: booking.bookingId, slotIds: bookedSlotIds,
              razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature,
            } });
            resolve({ ok: true });
          },
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
          theme: { color: "#00e87a" },
        });
        rzp.open();
      });
    },
    onSuccess: (r) => {
      toast.success(r?.mock ? "Booking confirmed (test mode)" : "Payment successful!");
      setSelectedHours([]);
      qc.invalidateQueries({ queryKey: ["slots", id] });
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
      nav({ to: "/dashboard" });
    },
    onError: (e: any) => toast.error(e.message ?? "Booking failed"),
  });

  if (!data) return <div className="max-w-7xl mx-auto px-6 py-20 text-center text-muted-2">Loading...</div>;
  const { venue, reviews } = data;
  const photos: string[] = (venue.images && venue.images.length ? venue.images : ["https://images.unsplash.com/photo-1459865264687-595d652de67e?w=1200"]);
  const dayPrice = Number(venue.price_per_hour);
  const nightPrice = (venue as any).night_price_per_hour != null ? Number((venue as any).night_price_per_hour) : dayPrice;
  const priceFor = (h: number) => (isNight(h) ? nightPrice : dayPrice);
  const bookedHours = new Set<number>((slots as any[]).filter((s) => s.is_booked || s.blocked).map((s) => Number(String(s.start_time).slice(0, 2))));
  const orderedSelection = [...selectedHours].sort((a, b) => HOUR_ORDER.indexOf(a) - HOUR_ORDER.indexOf(b));
  const total = orderedSelection.reduce((sum, h) => sum + priceFor(h), 0);
  const advance = Math.round(total * 0.2);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <div className="grid lg:grid-cols-5 gap-8">
        {/* LEFT — info + booking */}
        <div className="lg:col-span-3 space-y-6 order-2 lg:order-1">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="chip-gold">{venue.sport}</span>
              <span className="chip"><Star className="w-3 h-3 fill-current" /> {Number(venue.rating).toFixed(1)} ({venue.review_count})</span>
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">{venue.name}</h1>
            <p className="text-muted-2 flex items-center gap-1"><MapPin className="w-4 h-4" /> {venue.address}</p>
          </div>

          <div className="card-surface p-6">
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="rounded-xl p-3 border border-g/30" style={{ background: "color-mix(in srgb, var(--color-g) 14%, transparent)" }}>
                <div className="text-[11px] uppercase tracking-wider text-muted-2">Day Price · 6 AM – 6 PM</div>
                <div className="font-display text-2xl font-bold text-g">₹{dayPrice.toLocaleString()}<span className="text-xs font-normal text-muted-2">/hour</span></div>
              </div>
              <div className="rounded-xl p-3 border border-g/30" style={{ background: "color-mix(in srgb, var(--color-g) 16%, #021a10)" }}>
                <div className="text-[11px] uppercase tracking-wider text-muted-2">Night Price · 6 PM – 6 AM</div>
                <div className="font-display text-2xl font-bold text-g">₹{nightPrice.toLocaleString()}<span className="text-xs font-normal text-muted-2">/hour</span></div>
              </div>
            </div>
            <label className="block text-xs uppercase tracking-wider text-muted-2 mb-2">Date</label>
            <input type="date" value={selectedDate} min={new Date().toISOString().slice(0,10)} onChange={(e) => { setSelectedDate(e.target.value); setSelectedHours([]); }} className="input-dark mb-4" />
            <label className="block text-xs uppercase tracking-wider text-muted-2 mb-2">Time slots</label>
            <div className="grid grid-cols-6 gap-2">
              {HOUR_ORDER.map((h) => {
                const night = isNight(h);
                const booked = bookedHours.has(h);
                const selected = selectedHours.includes(h);
                return (
                  <button
                    key={h}
                    disabled={booked}
                    onClick={() => setSelectedHours((p) => p.includes(h) ? p.filter((x) => x !== h) : [...p, h])}
                    title={`${hourLabel(h)} · ${night ? "Night" : "Day"} · ₹${priceFor(h).toLocaleString()}/hour`}
                    className={`text-xs py-2 rounded-lg border font-medium transition ${booked ? "opacity-30 line-through cursor-not-allowed border-white/5" : selected ? "border-g font-bold" : "border-white/10 hover:border-g/60"}`}
                    style={booked ? undefined : selected
                      ? { background: "var(--color-g)", color: "var(--color-d0, #04080c)" }
                      : { background: night ? "color-mix(in srgb, var(--color-g) 20%, #021a10)" : "color-mix(in srgb, var(--color-g) 28%, transparent)" }}
                  >{hourLabel(h)}</button>
                );
              })}
            </div>
            <div className="flex items-center gap-4 mt-3 text-[11px] text-muted-2">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded" style={{ background: "color-mix(in srgb, var(--color-g) 28%, transparent)" }} /> Day</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded" style={{ background: "color-mix(in srgb, var(--color-g) 20%, #021a10)" }} /> Night</span>
            </div>
            {orderedSelection.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/5 space-y-2 text-sm">
                {orderedSelection.map((h) => (
                  <div key={h} className="flex justify-between">
                    <span className="text-muted-2">Selected: <span className="text-white font-medium">{hourLabel(h)}</span> · {isNight(h) ? "Night" : "Day"}</span>
                    <span>₹{priceFor(h).toLocaleString()}/hour</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-white pt-2 border-t border-white/5"><span>Total ({orderedSelection.length}h)</span><span>₹{total.toLocaleString()}</span></div>
                <div className="flex justify-between font-bold text-white"><span>Advance (20%)</span><span className="text-g">₹{advance.toLocaleString()}</span></div>
                <div className="flex justify-between text-xs text-muted-2"><span>Balance at venue</span><span>₹{(total - advance).toLocaleString()}</span></div>
              </div>
            )}
            <button onClick={() => bookMut.mutate()} disabled={selectedHours.length === 0 || bookMut.isPending} className="btn-primary w-full mt-4">
              {bookMut.isPending ? "Processing..." : selectedHours.length ? `Book & pay ₹${advance.toLocaleString()}` : "Select slots"}
            </button>
            {!session && <p className="text-xs text-muted-2 text-center mt-2">You'll be asked to sign in</p>}
          </div>

          <div className="card-surface p-6">
            <h2 className="font-display text-xl font-semibold mb-3">About</h2>
            <p className="text-muted-2">{venue.description}</p>
          </div>
          {venue.amenities?.length > 0 && (
            <div className="card-surface p-6">
              <h2 className="font-display text-xl font-semibold mb-3">Amenities</h2>
              <div className="flex flex-wrap gap-2">{venue.amenities.map((a: string) => <span key={a} className="chip-muted">{a}</span>)}</div>
            </div>
          )}

          <div className="card-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold">Reviews ({reviews.length})</h2>
              {session && <button onClick={() => setReviewOpen(true)} className="btn-ghost text-sm py-2 px-3">Write a review</button>}
            </div>
            {reviews.length === 0 ? <p className="text-muted-2 text-sm">No reviews yet. Be the first!</p> : (
              <div className="space-y-4">
                {reviews.map((r: any) => (
                  <div key={r.id} className="border-b border-white/5 pb-4 last:border-0">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-8 h-8 rounded-full bg-d3 flex items-center justify-center text-xs font-bold text-g">{(r.profiles?.full_name ?? "?").slice(0,1).toUpperCase()}</div>
                      <div className="font-medium">{r.profiles?.full_name ?? "Anonymous"}</div>
                      <div className="chip text-xs"><Star className="w-3 h-3 fill-current" /> {r.rating}</div>
                    </div>
                    {r.comment && <p className="text-sm text-muted-2 mt-1">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — photo gallery */}
        <div className="lg:col-span-2 order-1 lg:order-2">
          <div className="sticky top-20 space-y-3">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-d2">
              <img src={photos[photoIdx]} alt={venue.name} className="w-full h-full object-cover" />
              {photos.length > 1 && (
                <>
                  <button onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)} className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
                  <button onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)} className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center"><ChevronRight className="w-5 h-5 text-white" /></button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {photos.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === photoIdx ? "bg-g w-6" : "bg-white/40 w-1.5"}`} />)}
                  </div>
                </>
              )}
            </div>
            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {photos.slice(0, 4).map((p, i) => (
                  <button key={i} onClick={() => setPhotoIdx(i)} className={`aspect-square rounded-lg overflow-hidden border-2 transition ${i === photoIdx ? "border-g" : "border-transparent opacity-60 hover:opacity-100"}`}>
                    <img src={p} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {venue.latitude && venue.longitude && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${venue.latitude},${venue.longitude}`} target="_blank" rel="noreferrer" className="btn-ghost w-full text-sm justify-center">
                <MapPin className="w-4 h-4" /> Open in Maps
              </a>
            )}
          </div>
        </div>
      </div>

      {reviewOpen && <ReviewModal onClose={() => setReviewOpen(false)} onSubmit={async (r, c) => { await submitReviewFn({ data: { venueId: id, rating: r, comment: c } }); toast.success("Review submitted"); setReviewOpen(false); qc.invalidateQueries({ queryKey: ["venue", id] }); }} />}
    </div>
  );
}

function ReviewModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (r: number, c: string) => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur flex items-center justify-center p-4" onClick={onClose}>
      <div className="card-surface p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl font-semibold">Rate this venue</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-2" /></button>
        </div>
        <div className="flex gap-2 mb-4">
          {[1,2,3,4,5].map((n) => (
            <button key={n} onClick={() => setRating(n)}>
              <Star className={`w-8 h-8 ${n <= rating ? "fill-gold text-gold" : "text-muted"}`} />
            </button>
          ))}
        </div>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share your experience (optional)" maxLength={500} rows={4} className="input-dark mb-4" />
        <button onClick={() => onSubmit(rating, comment)} className="btn-primary w-full"><CheckCircle2 className="w-4 h-4" /> Submit review</button>
      </div>
    </div>
  );
}