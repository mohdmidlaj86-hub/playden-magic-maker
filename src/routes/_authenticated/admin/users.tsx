import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { adminListUsers, adminSetUserActive } from "@/lib/admin-users.functions";

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: AdminUsers,
});

function AdminUsers() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminListUsers);
  const setActiveFn = useServerFn(adminSetUserActive);
  const [tab, setTab] = useState<"all" | "owner" | "customer">("all");
  const [q, setQ] = useState("");

  const { data: users = [] } = useQuery({ queryKey: ["admin-users"], queryFn: () => listFn() });
  const filtered = users.filter((u: any) => {
    const roleOk = tab === "all" || u.roles.includes(tab);
    const text = `${u.full_name ?? ""} ${u.email ?? ""} ${u.phone ?? ""}`.toLowerCase();
    return roleOk && (!q || text.includes(q.toLowerCase()));
  });

  async function toggle(u: any) {
    try {
      await setActiveFn({ data: { userId: u.id, active: !u.is_active } });
      toast.success(u.is_active ? "Access disabled" : "Access enabled");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update access");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 items-center">
        {(["all", "customer", "owner"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize ${tab === t ? "bg-g text-d0" : "text-muted-2 hover:text-white hover:bg-white/5"}`}
          >
            {t === "all" ? "Everyone" : t === "customer" ? "Players" : "Turf owners"}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email or phone"
          className="field flex-1 min-w-[200px]"
        />
      </div>

      <div className="grid gap-3">
        {filtered.map((u: any) => (
          <div key={u.id} className="card-surface p-4 flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[180px]">
              <div className="font-display font-semibold">{u.full_name || "Player"}</div>
              <div className="text-xs text-muted-2">{u.email ?? "—"}{u.phone ? ` · ${u.phone}` : ""}</div>
            </div>
            <div className="flex gap-1 flex-wrap">
              {u.roles.map((r: string) => (
                <span key={r} className="text-[11px] uppercase tracking-wider px-2 py-1 rounded bg-white/5 text-muted-2">{r}</span>
              ))}
            </div>
            <div className="text-xs text-muted-2">
              {u.bookings} bookings{u.venues ? ` · ${u.venues} venues` : ""}
            </div>
            <div className="text-xs text-muted-2">{new Date(u.created_at).toLocaleDateString("en-IN")}</div>
            <button
              onClick={() => toggle(u)}
              className={`px-3 py-2 rounded-lg text-sm font-medium ${u.is_active ? "bg-white/5 text-muted-2 hover:text-white" : "bg-g text-d0"}`}
            >
              {u.is_active ? "Disable access" : "Enable access"}
            </button>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="card-surface p-8 text-center text-muted-2">No members found.</div>
        )}
      </div>
    </div>
  );
}
