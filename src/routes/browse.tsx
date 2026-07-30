import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listVenues } from "@/lib/venues.functions";
import { VenueCard } from "@/components/venue-card";
import { Search } from "lucide-react";
import { z } from "zod";

const searchSchema = z.object({
  sport: z.string().optional(),
  city: z.string().optional(),
  q: z.string().optional(),
  maxPrice: z.number().optional(),
});

export const Route = createFileRoute("/browse")({
  head: () => ({ meta: [
    { title: "Browse Venues — PlayDen" },
    { name: "description", content: "Search and filter turfs by sport, city and price. Book with instant confirmation." },
    { property: "og:title", content: "Browse Venues — PlayDen" },
    { property: "og:description", content: "Find and book the perfect venue near you." },
  ] }),
  validateSearch: (s) => searchSchema.parse(s),
  component: Browse,
});

function Browse() {
  const search = Route.useSearch();
  const nav = useNavigate({ from: "/browse" });
  // Load every approved venue once; areas + filters are derived from live data
  // so players never have to pick a location manually.
  const { data: all = [], isLoading } = useQuery({
    queryKey: ["venues", "all"],
    queryFn: () => listVenues({ data: {} }),
  });

  const sports = Array.from(new Set(all.map((v: any) => v.sport))).sort();
  const areas = Array.from(new Set(all.map((v: any) => v.city).filter(Boolean))).sort();

  const q = (search.q ?? "").trim().toLowerCase();
  const venues = all.filter((v: any) => {
    if (search.sport && v.sport !== search.sport) return false;
    if (search.city && v.city !== search.city) return false;
    if (search.maxPrice && Number(v.price_per_hour) > search.maxPrice) return false;
    if (q && !`${v.name} ${v.city} ${v.address ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const setArea = (city?: string) => nav({ search: (p: any) => ({ ...p, city }) });

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="font-display text-4xl font-bold mb-2">Turfs in Kasaragod</h1>
        <p className="text-muted-2">Pick an area — available turfs and time slots show up instantly.</p>
      </div>

      <div className="card-surface p-4 mb-8 flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
          <input
            defaultValue={search.q}
            placeholder="Search turf or area..."
            className="input-dark pl-10"
            onChange={(e) => nav({ search: (p: any) => ({ ...p, q: e.target.value || undefined }) })}
          />
        </div>
        <select value={search.sport ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, sport: e.target.value || undefined }) })} className="input-dark md:w-40">
          <option value="">All sports</option>
          {sports.map((s: any) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={search.maxPrice ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, maxPrice: e.target.value ? Number(e.target.value) : undefined }) })} className="input-dark md:w-40">
          <option value="">Any price</option>
          <option value="600">Under ₹600/hr</option>
          <option value="1000">Under ₹1000/hr</option>
          <option value="1500">Under ₹1500/hr</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        <button onClick={() => setArea(undefined)} className={!search.city ? "chip-gold" : "chip-muted"}>All areas ({all.length})</button>
        {areas.map((c: any) => (
          <button key={c} onClick={() => setArea(c)} className={search.city === c ? "chip-gold" : "chip-muted"}>
            {c} ({all.filter((v: any) => v.city === c).length})
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-center text-muted-2 py-20">Loading...</div>
      ) : venues.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <p className="text-muted-2 mb-3">No turfs match your filters in {search.city ?? "Kasaragod"}.</p>
          <button onClick={() => nav({ search: {} as any })} className="btn-ghost text-sm py-2 px-3">Show all turfs</button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-2 mb-4">{venues.length} turf{venues.length === 1 ? "" : "s"} available{search.city ? ` in ${search.city}` : " across Kasaragod"}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {venues.map((v: any) => <VenueCard key={v.id} v={v} />)}
          </div>
        </>
      )}
    </div>
  );
}