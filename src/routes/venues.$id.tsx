import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { getVenue, listSlots } from "@/lib/venues.functions";
import { createBooking, confirmBooking } from "@/lib/bookings.functions";
import { createRazorpayOrder, verifyRazorpayPayment } from "@/lib/razorpay.functions";
import { submitReview } from "@/lib/reviews.functions";
import { supabase } from "@/integrations/supabase/client";
import { Star, MapPin, CheckCircle2, X } from "lucide-react";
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

function VenuePage() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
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
      const booking = await createBookingFn({ data: { venueId: id, slotIds: selectedSlots } });
      const order = await createOrderFn({ data: { bookingId: booking.bookingId } });
      if (order.mock || !order.keyId || !order.orderId) {
        await confirmBookingFn({ data: { bookingId: booking.bookingId, slotIds: selectedSlots, paymentMethod: "test" } });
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
              bookingId: booking.bookingId, slotIds: selectedSlots,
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
      setSelectedSlots([]);
      qc.invalidateQueries({ queryKey: ["slots", id] });
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
      nav({ to: "/dashboard" });
    },
    onError: (e: any) => toast.error(e.message ?? "Booking failed"),
  });

  if (!data) return <div className="max-w-7xl mx-auto px-6 py-20 text-center text-muted-2">Loading...</div>;
  const { venue, reviews } = data;
  const total = selectedSlots.length * Number(venue.price_per_hour);
  const advance = Math.round(total * 0.2);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <img src={venue.images?.[0]} alt={venue.name} className="w-full h-80 object-cover rounded-2xl" />
        <img src={venue.images?.[1] ?? venue.images?.[0]} alt="" className="w-full h-80 object-cover rounded-2xl hidden md:block" />
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="chip-gold">{venue.sport}</span>
              <span className="chip"><Star className="w-3 h-3 fill-current" /> {Number(venue.rating).toFixed(1)} ({venue.review_count})</span>
            </div>
            <h1 className="font-display text-4xl font-bold mb-2">{venue.name}</h1>
            <p className="text-muted-2 flex items-center gap-1"><MapPin className="w-4 h-4" /> {venue.address}</p>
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

        <div className="lg:col-span-1">
          <div className="card-surface p-6 sticky top-20">
            <div className="flex items-baseline gap-2 mb-4">
              <span className="font-display text-3xl font-bold text-g">₹{Number(venue.price_per_hour).toLocaleString()}</span>
              <span className="text-sm text-muted-2">/ hour</span>
            </div>
            <label className="block text-xs uppercase tracking-wider text-muted-2 mb-2">Date</label>
            <input type="date" value={selectedDate} min={new Date().toISOString().slice(0,10)} onChange={(e) => { setSelectedDate(e.target.value); setSelectedSlots([]); }} className="input-dark mb-4" />
            <label className="block text-xs uppercase tracking-wider text-muted-2 mb-2">Time slots</label>
            <div className="grid grid-cols-3 gap-2 max-h-60 overflow-auto pr-1">
              {slots.map((s: any) => {
                const selected = selectedSlots.includes(s.id);
                return (
                  <button key={s.id} disabled={s.is_booked} onClick={() => setSelectedSlots((p) => p.includes(s.id) ? p.filter(x=>x!==s.id) : [...p, s.id])} className={`text-xs py-2 rounded-lg border transition ${s.is_booked ? "opacity-30 line-through cursor-not-allowed border-white/5" : selected ? "bg-g text-d0 border-g font-bold" : "border-white/10 hover:border-g/50"}`}>{s.start_time.slice(0,5)}</button>
                );
              })}
            </div>
            {selectedSlots.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/5 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-2">{selectedSlots.length}h × ₹{venue.price_per_hour}</span><span>₹{total}</span></div>
                <div className="flex justify-between font-bold text-white"><span>Advance (20%)</span><span className="text-g">₹{advance}</span></div>
                <div className="flex justify-between text-xs text-muted-2"><span>Balance at venue</span><span>₹{total - advance}</span></div>
              </div>
            )}
            <button onClick={() => bookMut.mutate()} disabled={selectedSlots.length === 0 || bookMut.isPending} className="btn-primary w-full mt-4">
              {bookMut.isPending ? "Processing..." : selectedSlots.length ? `Book & pay ₹${advance}` : "Select slots"}
            </button>
            {!session && <p className="text-xs text-muted-2 text-center mt-2">You'll be asked to sign in</p>}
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