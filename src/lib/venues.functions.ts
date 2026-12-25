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
  .inputValidator((data: { sport?: string; city?: string; district?: string; category?: string; q?: string; maxPrice?: number } | undefined) => data ?? {})
  .handler(async ({ data }) => {
    const sb = serverPublic();
    let q = sb.from("venues").select("id,name,sport,city,district,category,address,price_per_hour,rating,review_count,images,tags,latitude,longitude").eq("status", "approved").order("rating", { ascending: false }).order("id");
    if (data.sport) q = q.eq("sport", data.sport);
    if (data.city) q = q.eq("city", data.city);
    if (data.district) q = q.eq("district", data.district);
    if (data.category) q = q.eq("category", data.category);
    if (data.q) q = q.ilike("name", `%${data.q}%`);
    if (data.maxPrice) q = q.lte("price_per_hour", data.maxPrice);
    const { data: rows, error } = await q.limit(100);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const searchVenues = createServerFn({ method: "GET" })
  .inputValidator((data: { sport?: string; district?: string; city?: string; category?: string; q?: string; maxPrice?: number; page?: number; pageSize?: number } | undefined) => data ?? {})
  .handler(async ({ data }) => {
    const sb = serverPublic();
    const pageSize = Math.max(1, Math.min(48, Math.floor(data.pageSize ?? 24)));
    const page = Math.max(1, Math.floor(data.page ?? 1));
    const offset = (page - 1) * pageSize;
    const columns = "id,name,sport,city,district,category,address,price_per_hour,rating,review_count,images,tags,latitude,longitude";
    let venuesQuery = sb.from("venues").select(columns, { count: "exact" }).eq("status", "approved").order("rating", { ascending: false }).order("id").range(offset, offset + pageSize - 1);
    let citiesQuery = sb.from("venues").select("city").eq("status", "approved").order("city").limit(1000);
    for (const [field, value] of [["sport", data.sport], ["district", data.district], ["city", data.city], ["category", data.category]] as const) {
      if (value) {
        venuesQuery = venuesQuery.eq(field, value);
        citiesQuery = citiesQuery.eq(field, value);
      }
    }
    if (data.q) venuesQuery = venuesQuery.ilike("name", `%${data.q}%`);
    if (data.maxPrice) venuesQuery = venuesQuery.lte("price_per_hour", data.maxPrice);

    const [venuesResult, citiesResult] = await Promise.all([venuesQuery, citiesQuery]);
    if (venuesResult.error) throw new Error(venuesResult.error.message);
    if (citiesResult.error) throw new Error(citiesResult.error.message);
    const cities = Array.from(new Set((citiesResult.data ?? []).map((row) => row.city))).filter(Boolean);
    return { venues: venuesResult.data ?? [], total: venuesResult.count ?? 0, cities, page, pageSize };
  });

export const getVenue = createServerFn({ method: "GET" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const sb = serverPublic();
    const { data: venue, error } = await sb.from("venues").select("*").eq("id", data.id).eq("status", "approved").maybeSingle();
    if (error) throw new Error(error.message);
    if (!venue) return null;
    const { data: reviews, error: reviewError } = await sb.from("reviews").select("id,rating,comment,created_at,user_id,profiles:profiles(full_name,avatar_url)").eq("venue_id", data.id).order("created_at", { ascending: false }).limit(20);
    if (reviewError) throw new Error(reviewError.message);
    const reviewIds = (reviews ?? []).map((review) => review.id);
    if (!reviewIds.length) return { venue, reviews: [] };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: photoRows, error: photoError } = await supabaseAdmin.from("review_photos").select("review_id,object_path").in("review_id", reviewIds).order("created_at", { ascending: true });
    if (photoError) throw new Error(photoError.message);
    const photosByReview = new Map<string, string[]>();
    await Promise.all((photoRows ?? []).map(async (photo) => {
      const { data: signed } = await supabaseAdmin.storage.from("review-photos").createSignedUrl(photo.object_path, 3600);
      if (!signed?.signedUrl) return;
      const urls = photosByReview.get(photo.review_id) ?? [];
      urls.push(signed.signedUrl);
      photosByReview.set(photo.review_id, urls);
    }));
    return { venue, reviews: (reviews ?? []).map((review) => ({ ...review, photos: photosByReview.get(review.id) ?? [] })) };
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
  return { venues: venues.count ?? 0, sports: sportSet.size, cities: citySet.size, districts: 14 };
});