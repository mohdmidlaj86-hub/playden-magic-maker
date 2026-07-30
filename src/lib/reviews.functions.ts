import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    venueId: z.string().uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(500).optional(),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("reviews").upsert({
      user_id: userId, venue_id: data.venueId, rating: data.rating, comment: data.comment ?? null,
    }, { onConflict: "user_id,venue_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });