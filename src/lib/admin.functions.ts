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

export const promoteToAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ code: z.string() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase.from("user_roles").select("id").eq("role", "admin").limit(1);
    if (existing && existing.length > 0) {
      const { data: me } = await context.supabase.from("user_roles").select("id").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
      if (!me) throw new Error("Only an admin can promote others");
    }
    const expected = process.env.ADMIN_BOOTSTRAP_CODE ?? "playden-admin-2026";
    if (data.code !== expected) throw new Error("Invalid code");
    await context.supabase.from("user_roles").upsert({ user_id: context.userId, role: "admin" as any }, { onConflict: "user_id,role" });
    return { ok: true };
  });