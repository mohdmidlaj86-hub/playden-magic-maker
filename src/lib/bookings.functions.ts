import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const createBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    venueId: z.string().uuid(),
    slotIds: z.array(z.string().uuid()).min(1).max(8),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: slots, error: sErr } = await supabase.from("slots").select("id,date,start_time,end_time,is_booked,venue_id").in("id", data.slotIds);
    if (sErr) throw new Error(sErr.message);
    if (!slots || slots.length !== data.slotIds.length) throw new Error("Some slots not found");
    if (slots.some((s) => s.is_booked)) throw new Error("One or more slots are already booked");
    if (slots.some((s) => s.venue_id !== data.venueId)) throw new Error("Slots do not belong to venue");
    const { data: venue, error: vErr } = await supabase.from("venues").select("price_per_hour").eq("id", data.venueId).maybeSingle();
    if (vErr || !venue) throw new Error("Venue not found");
    const sorted = [...slots].sort((a, b) => a.start_time.localeCompare(b.start_time));
    const duration = sorted.length;
    const total = Number(venue.price_per_hour) * duration;
    const advance = Math.round(total * 0.2);
    const balance = total - advance;
    const { data: booking, error: bErr } = await supabase.from("bookings").insert({
      user_id: userId, venue_id: data.venueId, slot_id: sorted[0].id,
      date: sorted[0].date, start_time: sorted[0].start_time, end_time: sorted[sorted.length-1].end_time,
      duration_hours: duration, total_amount: total, advance_paid: 0, balance_amount: balance + advance,
      payment_status: "pending", booking_status: "pending",
    }).select().single();
    if (bErr || !booking) throw new Error(bErr?.message ?? "Booking failed");
    return { bookingId: booking.id, total, advance, slotIds: data.slotIds };
  });

export const confirmBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ bookingId: z.string().uuid(), slotIds: z.array(z.string().uuid()), paymentMethod: z.string().optional() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: booking, error } = await supabase.from("bookings").select("*").eq("id", data.bookingId).eq("user_id", userId).maybeSingle();
    if (error || !booking) throw new Error("Booking not found");
    const advance = Math.round(Number(booking.total_amount) * 0.2);
    await supabase.from("bookings").update({
      advance_paid: advance,
      balance_amount: Number(booking.total_amount) - advance,
      payment_status: "partial",
      booking_status: "confirmed",
    }).eq("id", data.bookingId);
    await supabase.from("payments").insert({
      booking_id: data.bookingId, user_id: userId, amount: advance,
      method: data.paymentMethod ?? "test", status: "paid",
    });
    for (const sid of data.slotIds) {
      await supabase.from("slots").update({ is_booked: true, booking_id: data.bookingId }).eq("id", sid);
    }
    return { ok: true };
  });

export const myBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase.from("bookings").select("*, venues(name,city,sport,images)").eq("user_id", userId).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ bookingId: z.string().uuid(), reason: z.string().max(300).optional() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("bookings").update({ booking_status: "cancelled", cancelled_at: new Date().toISOString(), cancellation_reason: data.reason ?? null }).eq("id", data.bookingId).eq("user_id", userId);
    await supabase.from("slots").update({ is_booked: false, booking_id: null }).eq("booking_id", data.bookingId);
    return { ok: true };
  });

export const myPayments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("payments").select("*, bookings(venue_id, venues(name))").eq("user_id", context.userId).order("created_at", { ascending: false });
    return data ?? [];
  });