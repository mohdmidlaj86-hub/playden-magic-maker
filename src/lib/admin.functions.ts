import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("Forbidden");
}

export const adminListVenues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data } = await context.supabase.from("venues").select("*").order("created_at", { ascending: false });
    return data ?? [];
  });

export const adminSetVenueStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected", "pending"]) }).parse(raw))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    await context.supabase.from("venues").update({ status: data.status }).eq("id", data.id);
    return { ok: true };
  });

export const adminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [v, b, p, r] = await Promise.all([
      context.supabase.from("venues").select("id", { count: "exact", head: true }),
      context.supabase.from("bookings").select("id", { count: "exact", head: true }),
      context.supabase.from("payments").select("amount"),
      context.supabase.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    const revenue = (p.data ?? []).reduce((s: number, x: any) => s + Number(x.amount ?? 0), 0);
    return { venues: v.count ?? 0, bookings: b.count ?? 0, users: r.count ?? 0, revenue };
  });
