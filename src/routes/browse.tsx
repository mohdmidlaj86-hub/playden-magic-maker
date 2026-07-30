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

const SPORTS = ["Cricket", "Football", "Badminton", "Tennis", "Basketball"];
const CITIES = ["Mumbai", "Bengaluru", "Delhi", "Hyderabad"];

function Browse() {
  const search = Route.useSearch();
  const nav = useNavigate({ from: "/browse" });
  const { data: venues = [], isLoading } = useQuery({
    queryKey: ["venues", search],
    queryFn: () => listVenues({ data: search }),
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="font-display text-4xl font-bold mb-2">Browse venues</h1>
        <p className="text-muted-2">Real availability. Instant booking.</p>
      </div>

      <div className="card-surface p-4 mb-8 flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
          <input
            defaultValue={search.q}
            placeholder="Search venues..."
            className="input-dark pl-10"
            onKeyDown={(e) => { if (e.key === "Enter") nav({ search: (p: any) => ({ ...p, q: (e.target as HTMLInputElement).value || undefined }) }); }}
          />
        </div>
        <select value={search.sport ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, sport: e.target.value || undefined }) })} className="input-dark md:w-40">
          <option value="">All sports</option>
          {SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={search.city ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, city: e.target.value || undefined }) })} className="input-dark md:w-40">
          <option value="">All cities</option>
          {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={search.maxPrice ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, maxPrice: e.target.value ? Number(e.target.value) : undefined }) })} className="input-dark md:w-40">
          <option value="">Any price</option>
          <option value="600">Under ₹600/hr</option>
          <option value="1000">Under ₹1000/hr</option>
          <option value="1500">Under ₹1500/hr</option>
        </select>
      </div>

      {isLoading ? (
        <div className="text-center text-muted-2 py-20">Loading...</div>
      ) : venues.length === 0 ? (
        <div className="card-surface p-12 text-center"><p className="text-muted-2">No venues match your filters.</p></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {venues.map((v: any) => <VenueCard key={v.id} v={v} />)}
        </div>
      )}
    </div>
  );
}