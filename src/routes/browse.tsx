import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { listVenues } from "@/lib/venues.functions";
import { VenueCard } from "@/components/venue-card";
import { Search, MapPin, Navigation } from "lucide-react";
import { z } from "zod";

const searchSchema = z.object({
  sport: z.string().optional(),
  area: z.string().optional(),
  q: z.string().optional(),
  maxPrice: z.number().optional(),
});

export const Route = createFileRoute("/browse")({
  head: () => ({ meta: [
    { title: "Browse Turfs in Kasaragod — PlayDen" },
    { name: "description", content: "Discover and book turfs across Kasaragod district — Uppala, Manjeshwar, Bekal, Cherkala, Kanhangad and more. See what's near you on the map." },
    { property: "og:title", content: "Browse Turfs in Kasaragod — PlayDen" },
    { property: "og:description", content: "Real availability across Kasaragod district. Book instantly." },
  ] }),
  validateSearch: (s) => searchSchema.parse(s),
  component: Browse,
});

const SPORTS = ["Cricket", "Football", "Badminton", "Tennis", "Basketball"];
const AREAS = ["Manjeshwar", "Uppala", "Mogral", "Kasaragod", "Cherkala", "Chattanchal", "Bandiyod", "Arikady", "Naimarmula", "Uliyathadka", "Nellikatta", "Uduma", "Kallar", "Chowki"];

// Kasaragod district approx center
const KSD_CENTER = { lat: 12.5, lng: 74.99 };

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
  const { data: venues = [], isLoading } = useQuery({
    queryKey: ["venues", search.sport, search.q, search.maxPrice],
    queryFn: () => listVenues({ data: { sport: search.sport, q: search.q, maxPrice: search.maxPrice } }),
  });

  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [sortByDistance, setSortByDistance] = useState(false);

  const filtered = useMemo(() => {
    let list = [...venues] as any[];
    if (search.area) list = list.filter((v) => (v.city ?? "").toLowerCase().includes(search.area!.toLowerCase()));
    if (sortByDistance && userLoc) {
      list = list.map((v) => ({
        ...v,
        _dist: v.latitude && v.longitude ? haversine(userLoc, { lat: Number(v.latitude), lng: Number(v.longitude) }) : Infinity,
      })).sort((a, b) => a._dist - b._dist);
    }
    return list;
  }, [venues, search.area, sortByDistance, userLoc]);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setSortByDistance(true); },
      () => { setUserLoc(KSD_CENTER); setSortByDistance(true); },
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <div className="chip-gold inline-flex mb-3"><MapPin className="w-3 h-3" /> Kasaragod, Kerala</div>
        <h1 className="font-display text-4xl font-bold mb-2">Turfs across Kasaragod district</h1>
        <p className="text-muted-2">Real availability. Instant booking. See what's near you on the map.</p>
      </div>

      <div className="card-surface p-4 mb-8 flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
          <input
            defaultValue={search.q}
            placeholder="Search turfs..."
            className="input-dark pl-10"
            onKeyDown={(e) => { if (e.key === "Enter") nav({ search: (p: any) => ({ ...p, q: (e.target as HTMLInputElement).value || undefined }) }); }}
          />
        </div>
        <select value={search.sport ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, sport: e.target.value || undefined }) })} className="input-dark md:w-40">
          <option value="">All sports</option>
          {SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={search.area ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, area: e.target.value || undefined }) })} className="input-dark md:w-44">
          <option value="">All areas</option>
          {AREAS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={search.maxPrice ?? ""} onChange={(e) => nav({ search: (p: any) => ({ ...p, maxPrice: e.target.value ? Number(e.target.value) : undefined }) })} className="input-dark md:w-40">
          <option value="">Any price</option>
          <option value="700">Under ₹700/hr</option>
          <option value="900">Under ₹900/hr</option>
          <option value="1200">Under ₹1200/hr</option>
        </select>
        <button onClick={useMyLocation} className="btn-primary md:w-auto whitespace-nowrap"><Navigation className="w-4 h-4" /> Near me</button>
      </div>

      <KasaragodMap venues={filtered} userLoc={userLoc} />

      {isLoading ? (
        <div className="text-center text-muted-2 py-20">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="card-surface p-12 text-center"><p className="text-muted-2">No venues match your filters.</p></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          {filtered.map((v: any) => (
            <div key={v.id} className="relative">
              <VenueCard v={v} />
              {sortByDistance && v._dist !== undefined && v._dist !== Infinity && (
                <span className="absolute top-3 left-1/2 -translate-x-1/2 chip-gold text-xs z-10">{v._dist.toFixed(1)} km away</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

declare global { interface Window { google: any; initPlayDenMap?: () => void; } }

function KasaragodMap({ venues, userLoc }: { venues: any[]; userLoc: { lat: number; lng: number } | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [ready, setReady] = useState(false);
  const key = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY as string | undefined;
  const channel = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID as string | undefined;

  useEffect(() => {
    if (!key) return;
    if ((window as any).google?.maps) { setReady(true); return; }
    if (document.getElementById("gmaps-js")) return;
    (window as any).initPlayDenMap = () => setReady(true);
    const s = document.createElement("script");
    s.id = "gmaps-js";
    s.async = true;
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=initPlayDenMap${channel ? `&channel=${channel}` : ""}`;
    document.body.appendChild(s);
  }, [key, channel]);

  useEffect(() => {
    if (!ready || !ref.current) return;
    if (!mapRef.current) {
      mapRef.current = new window.google.maps.Map(ref.current, {
        center: KSD_CENTER, zoom: 10,
        styles: [
          { elementType: "geometry", stylers: [{ color: "#0d1520" }] },
          { elementType: "labels.text.stroke", stylers: [{ color: "#04080c" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#8a95a5" }] },
          { featureType: "road", elementType: "geometry", stylers: [{ color: "#1a2332" }] },
          { featureType: "water", elementType: "geometry", stylers: [{ color: "#050a12" }] },
          { featureType: "poi", stylers: [{ visibility: "off" }] },
        ],
        disableDefaultUI: true, zoomControl: true,
      });
    }
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
    const bounds = new window.google.maps.LatLngBounds();
    venues.forEach((v) => {
      if (!v.latitude || !v.longitude) return;
      const pos = { lat: Number(v.latitude), lng: Number(v.longitude) };
      const marker = new window.google.maps.Marker({
        position: pos, map: mapRef.current, title: v.name,
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#00e87a", fillOpacity: 1, strokeColor: "#04080c", strokeWeight: 2 },
      });
      const info = new window.google.maps.InfoWindow({
        content: `<div style="color:#04080c;font-family:sans-serif;padding:4px 6px;min-width:180px"><div style="font-weight:700;margin-bottom:4px">${v.name}</div><div style="font-size:12px;color:#556">${v.city} · ${v.sport}</div><div style="font-size:13px;margin-top:6px;color:#00845a;font-weight:700">₹${v.price_per_hour}/hr</div><a href="/venues/${v.id}" style="display:inline-block;margin-top:8px;background:#00e87a;color:#04080c;padding:6px 10px;border-radius:6px;text-decoration:none;font-weight:700;font-size:12px">Book</a></div>`,
      });
      marker.addListener("click", () => info.open({ anchor: marker, map: mapRef.current }));
      markersRef.current.push(marker);
      bounds.extend(pos);
    });
    if (userLoc) {
      const um = new window.google.maps.Marker({
        position: userLoc, map: mapRef.current, title: "You",
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#f5c518", fillOpacity: 1, strokeColor: "#04080c", strokeWeight: 3 },
      });
      markersRef.current.push(um);
      bounds.extend(userLoc);
    }
    if (!bounds.isEmpty()) mapRef.current.fitBounds(bounds, 60);
  }, [ready, venues, userLoc]);

  if (!key) {
    return <div className="card-surface p-6 mb-4 text-sm text-muted-2 flex items-center gap-2"><MapPin className="w-4 h-4 text-g" /> Map unavailable — Google Maps key not configured.</div>;
  }
  return (
    <div className="card-surface overflow-hidden mb-2">
      <div ref={ref} className="w-full h-[380px]" />
    </div>
  );
}