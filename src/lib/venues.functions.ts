import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function serverPublic() {
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(process.env.SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const listVenues = createServerFn({ method: "GET" })
  .inputValidator((data: { sport?: string; city?: string; q?: string; maxPrice?: number } | undefined) => data ?? {})
  .handler(async ({ data }) => {
    const sb = serverPublic();
    let q = sb.from("venues").select("id,name,sport,city,address,price_per_hour,rating,review_count,images,tags,latitude,longitude").eq("status", "approved").order("rating", { ascending: false });
    if (data.sport) q = q.eq("sport", data.sport);
    if (data.city) q = q.eq("city", data.city);
    if (data.q) q = q.ilike("name", `%${data.q}%`);
    if (data.maxPrice) q = q.lte("price_per_hour", data.maxPrice);
    const { data: rows, error } = await q.limit(100);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getVenue = createServerFn({ method: "GET" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const sb = serverPublic();
    const { data: venue, error } = await sb.from("venues").select("*").eq("id", data.id).eq("status", "approved").maybeSingle();
    if (error) throw new Error(error.message);
    if (!venue) return null;
    const { data: reviews } = await sb.from("reviews").select("id,rating,comment,created_at,user_id,profiles:profiles(full_name,avatar_url)").eq("venue_id", data.id).order("created_at", { ascending: false }).limit(20);
    return { venue, reviews: reviews ?? [] };
  });

export const listSlots = createServerFn({ method: "GET" })
  .inputValidator((data: { venueId: string; date: string }) => data)
  .handler(async ({ data }) => {
    const sb = serverPublic();
    const { data: rows, error } = await sb.from("slots").select("id,start_time,end_time,is_booked,blocked").eq("venue_id", data.venueId).eq("date", data.date).order("start_time");
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const homeStats = createServerFn({ method: "GET" }).handler(async () => {
  const sb = serverPublic();
  const [venues, sports, cities] = await Promise.all([
    sb.from("venues").select("id", { count: "exact", head: true }).eq("status", "approved"),
    sb.from("venues").select("sport").eq("status", "approved"),
    sb.from("venues").select("city").eq("status", "approved"),
  ]);
  const sportSet = new Set((sports.data ?? []).map((r: any) => r.sport));
  const citySet = new Set((cities.data ?? []).map((r: any) => r.city));
  return { venues: venues.count ?? 0, sports: sportSet.size, cities: citySet.size };
});