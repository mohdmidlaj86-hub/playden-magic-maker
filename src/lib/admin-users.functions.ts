import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-guard";
import { z } from "zod";

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [{ data: profiles }, { data: roles }, { data: bookings }, { data: venues }] =
      await Promise.all([
        context.supabase
          .from("profiles")
          .select("id,full_name,phone,avatar_url,is_active,created_at")
          .order("created_at", { ascending: false }),
        context.supabase.from("user_roles").select("user_id,role"),
        context.supabase.from("bookings").select("user_id"),
        context.supabase.from("venues").select("id,owner_id"),
      ]);

    const emails = new Map<string, string>();
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of list?.users ?? []) if (u.email) emails.set(u.id, u.email);
    } catch {
      /* emails are optional */
    }

    const roleMap = new Map<string, string[]>();
    for (const r of roles ?? []) {
      const list = roleMap.get(r.user_id) ?? [];
      list.push(r.role as string);
      roleMap.set(r.user_id, list);
    }
    const bookingCount = new Map<string, number>();
    for (const b of bookings ?? [])
      bookingCount.set(b.user_id, (bookingCount.get(b.user_id) ?? 0) + 1);
    const venueCount = new Map<string, number>();
    for (const v of venues ?? [])
      if (v.owner_id) venueCount.set(v.owner_id, (venueCount.get(v.owner_id) ?? 0) + 1);

    return (profiles ?? []).map((p: any) => ({
      ...p,
      email: emails.get(p.id) ?? null,
      roles: roleMap.get(p.id) ?? ["customer"],
      bookings: bookingCount.get(p.id) ?? 0,
      venues: venueCount.get(p.id) ?? 0,
    }));
  });

export const adminSetUserActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) =>
    z.object({ userId: z.string().uuid(), active: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("You cannot disable your own account");
    const { error } = await context.supabase
      .from("profiles")
      .update({ is_active: data.active })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
