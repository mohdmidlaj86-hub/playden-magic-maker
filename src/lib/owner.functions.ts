import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { assertActiveAccount } from "@/lib/owner-guard";

export const createVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    name: z.string().trim().min(2).max(120),
    sport: z.string().trim().min(2).max(40),
    city: z.string().trim().min(2).max(60),
    address: z.string().trim().min(3).max(240),
    description: z.string().trim().max(1000).optional(),
    price_per_hour: z.number().min(0),
    images: z.array(z.string().url()).max(6).default([]),
    tags: z.array(z.string().max(30)).max(10).default([]),
    amenities: z.array(z.string().max(30)).max(15).default([]),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertActiveAccount(supabase, userId);
    const { data: v, error } = await supabase.from("venues").insert({ ...data, owner_id: userId, status: "pending" }).select().single();
    if (error) throw new Error(error.message);
    return v;
  });

export const myVenues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("venues").select("*").eq("owner_id", context.userId).order("created_at", { ascending: false });
    return data ?? [];
  });

export const generateSlotsForVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    venueId: z.string().uuid(),
    days: z.number().int().min(1).max(30).default(14),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertActiveAccount(supabase, userId);
    const { data: v } = await supabase.from("venues").select("id,owner_id,open_time,close_time").eq("id", data.venueId).maybeSingle();
    if (!v || v.owner_id !== userId) throw new Error("Not authorized");
    const rows: any[] = [];
    const today = new Date();
    const startHour = Number((v.open_time as string).slice(0, 2));
    const endHour = Number((v.close_time as string).slice(0, 2));
    for (let d = 0; d < data.days; d++) {
      const date = new Date(today); date.setDate(date.getDate() + d);
      const dateStr = date.toISOString().slice(0, 10);
      for (let h = startHour; h < endHour; h++) {
        rows.push({ venue_id: data.venueId, date: dateStr, start_time: `${String(h).padStart(2,"0")}:00`, end_time: `${String(h+1).padStart(2,"0")}:00` });
      }
    }
    await supabase.from("slots").upsert(rows, { onConflict: "venue_id,date,start_time", ignoreDuplicates: true });
    return { inserted: rows.length };
  });

export const ownerBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("bookings").select("*, venues!inner(id,name,owner_id)").eq("venues.owner_id", context.userId).order("created_at", { ascending: false });
    return data ?? [];
  });

export const ownerStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: venues } = await context.supabase.from("venues").select("id").eq("owner_id", context.userId);
    const venueIds = (venues ?? []).map((v: any) => v.id);
    if (venueIds.length === 0) return { venues: 0, bookings: 0, revenue: 0 };
    const { data: bookings } = await context.supabase.from("bookings").select("advance_paid,total_amount,booking_status").in("venue_id", venueIds);
    const revenue = (bookings ?? []).reduce((s: number, b: any) => s + Number(b.advance_paid ?? 0), 0);
    return { venues: venueIds.length, bookings: (bookings ?? []).length, revenue };
  });