import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertActiveAccount } from "@/lib/owner-guard";

export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const { data: profile } = await supabase.from("profiles").select("full_name,phone,avatar_url,is_active").eq("id", userId).maybeSingle();
    return {
      userId,
      roles: (data ?? []).map((r: any) => r.role as string),
      isActive: profile ? profile.is_active !== false : true,
      profile: profile ?? { full_name: "", phone: "", avatar_url: "", is_active: true },
    };
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: any) => ({
    full_name: String(raw?.full_name ?? "").slice(0, 100),
    phone: String(raw?.phone ?? "").slice(0, 20),
  }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("profiles").update({ full_name: data.full_name, phone: data.phone }).eq("id", userId);
    return { ok: true };
  });

export const requestOwnerRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertActiveAccount(supabase, userId);
    await supabase.from("user_roles").upsert({ user_id: userId, role: "owner" as any }, { onConflict: "user_id,role" });
    return { ok: true };
  });