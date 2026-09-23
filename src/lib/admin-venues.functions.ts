import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-guard";
import { z } from "zod";

const SIGN_SECONDS = 60 * 60 * 24 * 365 * 5;

export const adminVenues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("venues")
      .select("*")
      .order("name", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const venueFields = z.object({
  name: z.string().trim().min(2).max(120),
  sport: z.string().trim().min(2).max(40),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().min(3).max(240),
  description: z.string().trim().max(2000).optional().nullable(),
  price_per_hour: z.number().min(0),
  night_price_per_hour: z.number().min(0).nullable().optional(),
  open_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  close_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  status: z.enum(["approved", "pending", "rejected"]),
  tags: z.array(z.string().max(30)).max(12).default([]),
  amenities: z.array(z.string().max(30)).max(20).default([]),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const adminUpdateVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    venueFields.partial().extend({ id: z.string().uuid() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { id, ...patch } = data;
    const { error } = await context.supabase.from("venues").update(patch as any).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminCreateVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => venueFields.parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: row, error } = await context.supabase
      .from("venues")
      .insert({ ...(data as any), images: [] })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const adminDeleteVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("venues").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Turns an uploaded storage path into a long-lived link and stores it on the venue. */
export const adminAddVenuePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ venueId: z.string().uuid(), path: z.string().min(3).max(300) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("venue-photos")
      .createSignedUrl(data.path, SIGN_SECONDS);
    if (sErr || !signed?.signedUrl) throw new Error(sErr?.message ?? "Could not create photo link");
    const url = signed.signedUrl.startsWith("http")
      ? signed.signedUrl
      : `${process.env.SUPABASE_URL}${signed.signedUrl}`;
    const { data: venue } = await context.supabase
      .from("venues")
      .select("images")
      .eq("id", data.venueId)
      .maybeSingle();
    const images = [...((venue?.images as string[]) ?? []), url];
    const { error } = await context.supabase
      .from("venues")
      .update({ images })
      .eq("id", data.venueId);
    if (error) throw new Error(error.message);
    return { images };
  });

export const adminSetVenueImages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({ venueId: z.string().uuid(), images: z.array(z.string().min(3)).max(20) })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("venues")
      .update({ images: data.images })
      .eq("id", data.venueId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** 24-hour schedule for one venue on one date. */
export const adminVenueSchedule = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({ venueId: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: slots } = await context.supabase
      .from("slots")
      .select("id,start_time,end_time,is_booked,blocked")
      .eq("venue_id", data.venueId)
      .eq("date", data.date);
    const { data: bookings } = await context.supabase
      .from("bookings")
      .select("id,start_time,end_time,duration_hours,booking_status,total_amount,user_id")
      .eq("venue_id", data.venueId)
      .eq("date", data.date)
      .neq("booking_status", "cancelled");
    return { slots: slots ?? [], bookings: bookings ?? [] };
  });

export const adminSetHourBlocked = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z
      .object({
        venueId: z.string().uuid(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        hour: z.number().int().min(0).max(23),
        blocked: z.boolean(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const start = `${String(data.hour).padStart(2, "0")}:00:00`;
    const end = `${String((data.hour + 1) % 24).padStart(2, "0")}:00:00`;
    const { data: existing } = await context.supabase
      .from("slots")
      .select("id,is_booked")
      .eq("venue_id", data.venueId)
      .eq("date", data.date)
      .eq("start_time", start)
      .maybeSingle();
    if (existing) {
      if (existing.is_booked && data.blocked) throw new Error("That hour is already booked");
      const { error } = await context.supabase
        .from("slots")
        .update({ blocked: data.blocked })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("slots").insert({
        venue_id: data.venueId,
        date: data.date,
        start_time: start,
        end_time: end,
        blocked: data.blocked,
      });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });
