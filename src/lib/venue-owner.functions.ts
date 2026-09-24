import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-guard";

/**
 * Venue owner access is granted by a per-venue invitation code (no public sign-up).
 * Every call re-validates the code server-side and scopes all data to that one venue.
 */

const SIGN_SECONDS = 60 * 60 * 24 * 365 * 5;
const codeField = z
  .string()
  .trim()
  .min(6)
  .max(40)
  .transform((s) => s.toUpperCase());

async function resolveInvite(code: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("venue_invites")
    .select("id,venue_id,is_active")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || !data.is_active) throw new Error("Invalid invitation code");
  return { supabaseAdmin, inviteId: data.id, venueId: data.venue_id };
}

export const ownerSignIn = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => z.object({ code: codeField }).parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin, inviteId, venueId } = await resolveInvite(data.code);
    await supabaseAdmin
      .from("venue_invites")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", inviteId);
    const { data: venue } = await supabaseAdmin
      .from("venues")
      .select("id,name,city")
      .eq("id", venueId)
      .maybeSingle();
    if (!venue) throw new Error("Invalid invitation code");
    return { venueId: venue.id, name: venue.name, city: venue.city };
  });

export const ownerVenue = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => z.object({ code: codeField }).parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const { data: venue, error } = await supabaseAdmin
      .from("venues")
      .select("*")
      .eq("id", venueId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!venue) throw new Error("Venue not found");
    return venue;
  });

const editableFields = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  sport: z.string().trim().min(2).max(40).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  address: z.string().trim().min(3).max(240).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  price_per_hour: z.number().min(0).optional(),
  night_price_per_hour: z.number().min(0).nullable().optional(),
  open_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  close_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  tags: z.array(z.string().max(30)).max(12).optional(),
  amenities: z.array(z.string().max(30)).max(20).optional(),
});

export const ownerUpdateVenue = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z.object({ code: codeField, patch: editableFields }).parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const { error } = await supabaseAdmin
      .from("venues")
      .update(data.patch as any)
      .eq("id", venueId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Uploads one photo (sent as a base64 data payload) and appends it to the venue gallery. */
export const ownerAddPhoto = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z
      .object({
        code: codeField,
        fileName: z.string().min(1).max(160),
        contentType: z.string().min(3).max(80),
        base64: z.string().min(16).max(9_000_000),
      })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    if (!data.contentType.startsWith("image/")) throw new Error("Only image files are allowed");
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const ext = (data.fileName.split(".").pop() ?? "jpg").toLowerCase().slice(0, 5);
    const path = `${venueId}/${crypto.randomUUID()}.${ext}`;
    const bytes = Buffer.from(data.base64, "base64");
    const { error: upErr } = await supabaseAdmin.storage
      .from("venue-photos")
      .upload(path, bytes, { contentType: data.contentType, cacheControl: "31536000" });
    if (upErr) throw new Error(upErr.message);
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("venue-photos")
      .createSignedUrl(path, SIGN_SECONDS);
    if (sErr || !signed?.signedUrl) throw new Error(sErr?.message ?? "Could not create photo link");
    const url = signed.signedUrl.startsWith("http")
      ? signed.signedUrl
      : `${process.env['SUPABASE_URL']}${signed.signedUrl}`;
    const { data: venue } = await supabaseAdmin
      .from("venues")
      .select("images")
      .eq("id", venueId)
      .maybeSingle();
    const images = [...(((venue?.images as string[] | null) ?? [])), url];
    const { error } = await supabaseAdmin.from("venues").update({ images }).eq("id", venueId);
    if (error) throw new Error(error.message);
    return { images };
  });

export const ownerSetImages = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z.object({ code: codeField, images: z.array(z.string().min(3)).max(20) }).parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const { error } = await supabaseAdmin
      .from("venues")
      .update({ images: data.images })
      .eq("id", venueId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const ownerSchedule = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z
      .object({ code: codeField, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const { data: slots } = await supabaseAdmin
      .from("slots")
      .select("id,start_time,end_time,is_booked,blocked")
      .eq("venue_id", venueId)
      .eq("date", data.date);
    const { data: bookings } = await supabaseAdmin
      .from("bookings")
      .select("id,start_time,end_time,duration_hours,booking_status")
      .eq("venue_id", venueId)
      .eq("date", data.date)
      .neq("booking_status", "cancelled");
    return { slots: slots ?? [], bookings: bookings ?? [] };
  });

export const ownerSetHourBlocked = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z
      .object({
        code: codeField,
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        hour: z.number().int().min(0).max(23),
        blocked: z.boolean(),
      })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const start = `${String(data.hour).padStart(2, "0")}:00:00`;
    const end = `${String((data.hour + 1) % 24).padStart(2, "0")}:00:00`;
    const { data: existing } = await supabaseAdmin
      .from("slots")
      .select("id,is_booked")
      .eq("venue_id", venueId)
      .eq("date", data.date)
      .eq("start_time", start)
      .maybeSingle();
    if (existing) {
      if (existing.is_booked && data.blocked) throw new Error("That hour is already booked");
      const { error } = await supabaseAdmin
        .from("slots")
        .update({ blocked: data.blocked })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("slots").insert({
        venue_id: venueId,
        date: data.date,
        start_time: start,
        end_time: end,
        blocked: data.blocked,
      });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const ownerVenueBookings = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z
      .object({
        code: codeField,
        status: z.enum(["pending", "confirmed", "cancelled", "completed"]).optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    let q = supabaseAdmin
      .from("bookings")
      .select(
        "id,user_id,date,start_time,end_time,duration_hours,total_amount,advance_paid,balance_amount,payment_status,booking_status,created_at",
      )
      .eq("venue_id", venueId)
      .order("date", { ascending: false })
      .limit(200);
    if (data.status) q = q.eq("booking_status", data.status);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((rows ?? []).map((b: any) => b.user_id)));
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id,full_name,phone")
        .in("id", ids);
      for (const p of profs ?? [])
        names.set(p.id, `${p.full_name ?? "Player"}${p.phone ? ` · ${p.phone}` : ""}`);
    }
    const stats = {
      total: (rows ?? []).length,
      confirmed: (rows ?? []).filter((b: any) => b.booking_status === "confirmed").length,
      revenue: (rows ?? [])
        .filter((b: any) => b.booking_status !== "cancelled")
        .reduce((s: number, b: any) => s + Number(b.advance_paid ?? 0), 0),
    };
    return {
      bookings: (rows ?? []).map((b: any) => ({ ...b, customer: names.get(b.user_id) ?? "Player" })),
      stats,
    };
  });

export const ownerCancelBooking = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z
      .object({ code: codeField, bookingId: z.string().uuid(), reason: z.string().max(300).optional() })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin, venueId } = await resolveInvite(data.code);
    const { data: booking } = await supabaseAdmin
      .from("bookings")
      .select("id,venue_id,date,start_time,end_time")
      .eq("id", data.bookingId)
      .maybeSingle();
    if (!booking || booking.venue_id !== venueId) throw new Error("Booking not found");
    const { error } = await supabaseAdmin
      .from("bookings")
      .update({
        booking_status: "cancelled",
        cancelled_at: new Date().toISOString(),
        cancellation_reason: data.reason ?? "Cancelled by venue",
      })
      .eq("id", booking.id);
    if (error) throw new Error(error.message);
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
    await supabaseAdmin
      .from("slots")
      .update({ is_booked: false, booking_id: null })
      .eq("venue_id", venueId)
      .eq("date", booking.date)
      .in("start_time", hours);
    await supabaseAdmin
      .from("slots")
      .update({ is_booked: false, booking_id: null })
      .eq("booking_id", booking.id);
    return { ok: true };
  });

/** Admin-only view of every venue's invitation code. */
export const adminVenueInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("venue_invites")
      .select("code,is_active,last_used_at,venues(name,city)");
    if (error) throw new Error(error.message);
    return data ?? [];
  });
