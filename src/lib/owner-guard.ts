import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Throws when the signed-in account has been deactivated by an admin.
 */
export async function assertActiveAccount(supabase: SupabaseClient<any>, userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data && data.is_active === false) {
    throw new Error("Your account has been disabled by the PlayDen team. Please contact support.");
  }
}
