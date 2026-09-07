import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const hh = (h: number) => `${String(h).padStart(2, "0")}:00:00`;
export const isNightHour = (h: number) => h >= 18 || h < 6;

export const createBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    venueId: z.string().uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    hours: z.array(z.number().int().min(0).max(23)).min(1).max(8),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: venue, error: vErr } = await supabase.from("venues").select("price_per_hour,night_price_per_hour").eq("id", data.venueId).maybeSingle();
    if (vErr || !venue) throw new Error("Venue not found");
    const dayPrice = Number(venue.price_per_hour);
    const nightPrice = venue.night_price_per_hour != null ? Number(venue.night_price_per_hour) : dayPrice;

    const hours = [...new Set(data.hours)].sort((a, b) => a - b);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing, error: exErr } = await supabaseAdmin
      .from("slots").select("id,start_time,is_booked,blocked")
      .eq("venue_id", data.venueId).eq("date", data.date)
      .in("start_time", hours.map(hh));
    if (exErr) throw new Error(exErr.message);
    if ((existing ?? []).some((s) => s.is_booked)) throw new Error("One or more hours are already booked");
    if ((existing ?? []).some((s: any) => s.blocked)) throw new Error("One or more hours are unavailable");


    const byHour = new Map<number, string>();
    for (const s of existing ?? []) byHour.set(Number(String(s.start_time).slice(0, 2)), s.id);
    const missing = hours.filter((h) => !byHour.has(h));
    if (missing.length) {
      const { data: inserted, error: insErr } = await supabaseAdmin.from("slots").insert(
        missing.map((h) => ({ venue_id: data.venueId, date: data.date, start_time: hh(h), end_time: hh((h + 1) % 24), is_booked: false })),
      ).select("id,start_time");
      if (insErr || !inserted) throw new Error(insErr?.message ?? "Could not reserve hours");
      for (const s of inserted) byHour.set(Number(String(s.start_time).slice(0, 2)), s.id);
    }

    const slotIds = hours.map((h) => byHour.get(h)!);
    const total = hours.reduce((sum, h) => sum + (isNightHour(h) ? nightPrice : dayPrice), 0);
    const duration = hours.length;
    const advance = Math.round(total * 0.2);
    const balance = total - advance;
    const { data: booking, error: bErr } = await supabase.from("bookings").insert({
      user_id: userId, venue_id: data.venueId, slot_id: slotIds[0],
      date: data.date, start_time: hh(hours[0]), end_time: hh((hours[hours.length - 1] + 1) % 24),
      duration_hours: duration, total_amount: total, advance_paid: 0, balance_amount: balance + advance,
      payment_status: "pending", booking_status: "pending",
    }).select().single();
    if (bErr || !booking) throw new Error(bErr?.message ?? "Booking failed");
    return { bookingId: booking.id, total, advance, slotIds };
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