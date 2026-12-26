import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { searchVenues } from "@/lib/venues.functions";
import { VenueCard } from "@/components/venue-card";
import { DISTRICT_MAP_CENTERS, KERALA_DISTRICTS, KERALA_MAP_CENTER, VENUE_CATEGORIES } from "@/lib/kerala-locations";
import { MapPin, Navigation, ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";

const searchSchema = z.object({
  district: z.string().optional(),
  category: z.string().optional(),
  sport: z.string().optional(),
  area: z.string().optional(),
  q: z.string().optional(),
  maxPrice: z.number().optional(),
  page: z.number().optional(),
});

export const Route = createFileRoute("/browse")({
  head: () => ({ meta: [
    { title: "Explore Sports Venues Across Kerala — PlayDen" },
    { name: "description", content: "Find approved sports turfs, Game Zones, and gyms across all 14 Kerala districts. Check real availability, photos, ratings, and prices." },
    { property: "og:title", content: "Explore Sports Venues Across Kerala — PlayDen" },
    { property: "og:description", content: "Find approved sports turfs, Game Zones, and gyms across Kerala." },
  ] }),
  validateSearch: (s) => searchSchema.parse(s),
  component: Browse,
});

const SPORTS = ["Cricket", "Football", "Badminton", "Tennis", "Basketball"];

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function Browse() {
  const search = Route.useSearch();
  const nav = useNavigate({ from: "/browse" });
  const page = Math.max(1, Math.floor(search.page ?? 1));
  const { data, isLoading, isError } = useQuery({
    queryKey: ["venues", "statewide", search.district, search.category, search.sport, search.area, search.q, search.maxPrice, page],
    queryFn: () => searchVenues({ data: {
      ...(search.district ? { district: search.district } : {}),
      ...(search.category ? { category: search.category } : {}),
      ...(search.sport ? { sport: search.sport } : {}),
      ...(search.area ? { city: search.area } : {}),
      ...(search.q ? { q: search.q } : {}),
      ...(search.maxPrice ? { maxPrice: search.maxPrice } : {}),
      page,
      pageSize: 24,
    } }),
  });
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [sortByDistance, setSortByDistance] = useState(false);

  const venues = useMemo(() => {
    const list = [...(data?.venues ?? [])] as any[];
    if (!sortByDistance || !userLoc) return list;
    return list.map((v) => ({
      ...v,
      _dist: v.latitude != null && v.longitude != null
        ? haversine(userLoc, { lat: Number(v.latitude), lng: Number(v.longitude) })
        : Infinity,
    })).sort((a, b) => a._dist - b._dist);
  }, [data?.venues, sortByDistance, userLoc]);

  const setFilter = (key: "district" | "category" | "sport" | "area" | "maxPrice", value: string) => {
    nav({ search: (prev) => ({
      ...prev,
      [key]: key === "maxPrice" ? (value ? Number(value) : undefined) : (value || undefined),
      page: undefined,
      ...(key === "district" ? { area: undefined } : {}),
    }) });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setSortByDistance(true); },
      () => { setUserLoc(DISTRICT_MAP_CENTERS[search.district ?? ""] ? { lat: DISTRICT_MAP_CENTERS[search.district ?? ""]![0], lng: DISTRICT_MAP_CENTERS[search.district ?? ""]![1] } : { lat: KERALA_MAP_CENTER[0], lng: KERALA_MAP_CENTER[1] }); setSortByDistance(true); },
    );
  };

  const districtLabel = search.district ?? "Kerala";
  const categoryLabel = VENUE_CATEGORIES.find((item) => item.value === search.category)?.label ?? "sports venues";
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 24)));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <div className="chip-gold inline-flex mb-3"><MapPin className="w-3 h-3" /> {districtLabel}, Kerala</div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold mb-2">Explore {categoryLabel} across {districtLabel}</h1>
      </div>

      <div className="card-surface p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select aria-label="District" value={search.district ?? ""} onChange={(e) => setFilter("district", e.target.value)} className="input-dark">
          <option value="">All Kerala districts</option>
          {KERALA_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
        </select>
        <select aria-label="Category" value={search.category ?? ""} onChange={(e) => setFilter("category", e.target.value)} className="input-dark">
          <option value="">All categories</option>
          {VENUE_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
        </select>
        <select aria-label="Sport" value={search.sport ?? ""} onChange={(e) => setFilter("sport", e.target.value)} className="input-dark">
          <option value="">All sports</option>
          {SPORTS.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
        </select>
        <select aria-label="Locality" value={search.area ?? ""} onChange={(e) => setFilter("area", e.target.value)} className="input-dark">
          <option value="">All localities</option>
          {(data?.cities ?? []).map((city) => <option key={city} value={city}>{city}</option>)}
        </select>
        <div className="flex gap-2">
          <select aria-label="Maximum price" value={search.maxPrice ?? ""} onChange={(e) => setFilter("maxPrice", e.target.value)} className="input-dark min-w-0 flex-1">
            <option value="">Any price</option>
            <option value="700">Under ₹700</option>
            <option value="900">Under ₹900</option>
            <option value="1200">Under ₹1,200</option>
          </select>
          <button onClick={useMyLocation} aria-label="Sort venues near me" className="btn-primary shrink-0 px-3"><Navigation className="w-4 h-4" /></button>
        </div>
      </div>

      <KeralaMap venues={venues} userLoc={userLoc} district={search.district} />

      <div className="flex items-center justify-between gap-3 mt-8 mb-4">
        <p className="text-sm text-muted-2">{data?.total ?? 0} approved {categoryLabel}</p>
        {sortByDistance && <span className="chip-gold text-xs">Sorted by distance</span>}
      </div>
      {isLoading ? (
        <div className="text-center text-muted-2 py-20">Loading venues…</div>
      ) : isError ? (
        <div className="card-surface p-10 text-center text-muted-2">We couldn’t load venues right now. Please try again.</div>
      ) : venues.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <h2 className="font-display text-2xl font-bold mb-2">Not available here yet</h2>
          <p className="text-muted-2">There are no approved {categoryLabel} in this selection yet. Try another district or category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {venues.map((venue: any) => (
            <div key={venue.id} className="relative">
              <VenueCard v={venue} />
              {sortByDistance && venue._dist !== undefined && venue._dist !== Infinity && (
                <span className="absolute top-3 left-1/2 -translate-x-1/2 chip-gold text-xs z-10">{venue._dist.toFixed(1)} km away</span>
              )}
            </div>
          ))}
        </div>
      )}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-3 mt-8" aria-label="Venue pages">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => nav({ search: (prev) => ({ ...prev, page: page - 1 }) })}><ChevronLeft className="w-4 h-4" /> Previous</button>
          <span className="text-sm text-muted-2">Page {page} of {totalPages}</span>
          <button className="btn-ghost" disabled={page >= totalPages} onClick={() => nav({ search: (prev) => ({ ...prev, page: page + 1 }) })}>Next <ChevronRight className="w-4 h-4" /></button>
        </nav>
      )}
    </div>
  );
}

function KeralaMap({ venues, userLoc, district }: { venues: any[]; userLoc: { lat: number; lng: number } | null; district?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !ref.current) return;
      leafletRef.current = L;
      const center = DISTRICT_MAP_CENTERS[district ?? ""] ?? KERALA_MAP_CENTER;
      const map = L.map(ref.current, { center, zoom: district ? 9 : 7, scrollWheelZoom: true, touchZoom: true });
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        maxZoom: 19,
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      requestAnimationFrame(() => map.invalidateSize());
      setReady(true);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      setReady(false);
    };
  }, [district]);

  useEffect(() => {
    const L = leafletRef.current;
    if (!ready || !L || !mapRef.current || !layerRef.current) return;
    layerRef.current.clearLayers();
    const points: [number, number][] = [];
    const icon = (color: string, size: number) => L.divIcon({
      className: "",
      html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #04080c;box-shadow:0 0 0 3px ${color}33"></span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });
    for (const venue of venues) {
      if (venue.latitude == null || venue.longitude == null) continue;
      const point: [number, number] = [Number(venue.latitude), Number(venue.longitude)];
      points.push(point);
      const popup = document.createElement("div");
      popup.style.cssText = "font-family:sans-serif;min-width:170px";
      const name = document.createElement("div");
      name.style.fontWeight = "700";
      name.textContent = venue.name;
      const location = document.createElement("div");
      location.style.cssText = "font-size:12px;color:#556";
      location.textContent = `${venue.city} · ${venue.district ?? "Kerala"} · ${venue.category ?? "turf"}`;
      const link = document.createElement("a");
      link.href = `/venues/${encodeURIComponent(venue.id)}`;
      link.textContent = "View venue";
      link.style.cssText = "display:inline-block;margin-top:8px;background:#00e87a;color:#04080c;padding:6px 10px;border-radius:6px;text-decoration:none;font-weight:700;font-size:12px";
      popup.append(name, location, link);
      L.marker(point, { icon: icon("#00e87a", 14), title: venue.name }).bindPopup(popup).addTo(layerRef.current);
    }
    if (userLoc) {
      const point: [number, number] = [userLoc.lat, userLoc.lng];
      points.push(point);
      L.marker(point, { icon: icon("#f5c518", 16), title: "You" }).bindPopup("You are here").addTo(layerRef.current);
    }
    if (points.length > 1) mapRef.current.fitBounds(points, { padding: [40, 40], maxZoom: 12 });
    else if (points.length === 1) mapRef.current.setView(points[0], district ? 10 : 9);
  }, [ready, venues, userLoc, district]);

  const categoryCounts = venues.reduce((counts: Record<string, number>, venue: any) => {
    const category = venue.category ?? "turf";
    counts[category] = (counts[category] ?? 0) + 1;
    return counts;
  }, {});

  return (
    <div className="card-surface overflow-hidden mb-2 relative">
      <div ref={ref} className="w-full h-[320px] sm:h-[380px] z-0" aria-label="Map of approved venues across Kerala" />
      <div className="absolute bottom-3 left-3 z-[400] chip-gold text-xs pointer-events-none">
        <MapPin className="w-3 h-3" /> {venues.filter((v) => v.latitude != null && v.longitude != null).length} verified locations on map
      </div>
      <div className="absolute top-3 right-3 z-[400] chip text-xs pointer-events-none">
        {categoryCounts.turf ?? 0} turfs · {categoryCounts.game_zone ?? 0} Game Zones · {categoryCounts.gym ?? 0} gyms
      </div>
    </div>
  );
}