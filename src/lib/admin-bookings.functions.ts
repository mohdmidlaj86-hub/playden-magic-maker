import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-guard";
import { z } from "zod";

export const adminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [venues, bookings, payments, profiles, roles, recent] = await Promise.all([
      context.supabase.from("venues").select("id,status"),
      context.supabase.from("bookings").select("id,booking_status,total_amount,created_at"),
      context.supabase.from("payments").select("amount,status"),
      context.supabase.from("profiles").select("id,full_name,created_at").order("created_at", { ascending: false }).limit(6),
      context.supabase.from("user_roles").select("user_id,role"),
      context.supabase
        .from("bookings")
        .select("id,date,start_time,end_time,total_amount,booking_status,created_at,venues(name)")
        .order("created_at", { ascending: false })
        .limit(8),
    ]);
    const roleRows = roles.data ?? [];
    const owners = new Set(roleRows.filter((r: any) => r.role === "owner").map((r: any) => r.user_id));
    const players = new Set(roleRows.filter((r: any) => r.role === "customer").map((r: any) => r.user_id));
    const revenue = (payments.data ?? []).reduce((s: number, p: any) => s + Number(p.amount ?? 0), 0);
    return {
      venues: (venues.data ?? []).length,
      pendingVenues: (venues.data ?? []).filter((v: any) => v.status === "pending").length,
      bookings: (bookings.data ?? []).length,
      revenue,
      players: players.size,
      owners: owners.size,
      recentBookings: recent.data ?? [],
      recentUsers: profiles.data ?? [],
    };
  });

export const adminBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        venueId: z.string().uuid().optional(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        status: z.enum(["pending", "confirmed", "cancelled", "completed"]).optional(),
      })
      .parse(raw ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    let q = context.supabase
      .from("bookings")
      .select(
        "id,user_id,venue_id,date,start_time,end_time,duration_hours,total_amount,advance_paid,balance_amount,payment_status,booking_status,cancellation_reason,created_at,venues(name,city)",
      )
      .order("created_at", { ascending: false })
      .limit(300);
    if (data.venueId) q = q.eq("venue_id", data.venueId);
    if (data.date) q = q.eq("date", data.date);
    if (data.status) q = q.eq("booking_status", data.status);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    const ids = Array.from(new Set((rows ?? []).map((b: any) => b.user_id)));
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await context.supabase
        .from("profiles")
        .select("id,full_name,phone")
        .in("id", ids);
      for (const p of profs ?? []) names.set(p.id, `${p.full_name ?? "Player"}${p.phone ? ` · ${p.phone}` : ""}`);
    }
    return (rows ?? []).map((b: any) => ({ ...b, customer: names.get(b.user_id) ?? "Player" }));
  });

export const adminUpdateBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["pending", "confirmed", "cancelled", "completed"]),
        reason: z.string().max(300).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const patch: any = { booking_status: data.status };
    if (data.status === "cancelled") {
      patch.cancelled_at = new Date().toISOString();
      patch.cancellation_reason = data.reason ?? "Cancelled by admin";
    }
    const { error } = await context.supabase.from("bookings").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.status === "cancelled") {
      const { data: booking } = await context.supabase
        .from("bookings")
        .select("venue_id,date,start_time,end_time")
        .eq("id", data.id)
        .maybeSingle();
      if (booking) {
        // Release every hour in the booked range, not just the first one.
        const startHour = Number(String(booking.start_time).slice(0, 2));
        const endHour = Number(String(booking.end_time).slice(0, 2));
        const hours: string[] = [];
        let h = startHour;
        for (let i = 0; i < 24; i++) {
          if (h === endHour) break;
          hours.push(`${String(h).padStart(2, "0")}:00:00`);
          h = (h + 1) % 24;
        }
        if (hours.length === 0) hours.push(`${String(startHour).padStart(2, "0")}:00:00`);
        await context.supabase
          .from("slots")
          .update({ is_booked: false, booking_id: null })
          .eq("venue_id", booking.venue_id)
          .eq("date", booking.date)
          .in("start_time", hours);
        await context.supabase
          .from("slots")
          .update({ is_booked: false, booking_id: null })
          .eq("booking_id", data.id);
      }
    }
    return { ok: true };
  });
