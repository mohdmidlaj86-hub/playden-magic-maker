import { Link } from "@tanstack/react-router";
import { Star, MapPin } from "lucide-react";

export function VenueCard({ v }: { v: any }) {
  const img = v.images?.[0] ?? "https://images.unsplash.com/photo-1459865264687-595d652de67e?w=800";
  const category = v.category ?? "turf";
  const categoryLabel = category === "gym" ? "Gym" : category === "game_zone" ? "Game Zone" : v.sport;
  const priceUnit = category === "gym" ? "/day from" : category === "game_zone" ? "/hour from" : "/hr";
  return (
    <Link to="/venues/$id" params={{ id: v.id }} className="card-surface card-hover overflow-hidden group animate-card-in block">
      <div className="relative aspect-[4/3] overflow-hidden bg-d2">
        <img src={img} alt={v.name} className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]" loading="lazy" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent" />
        <div className="absolute top-3 left-3"><span className="chip-gold">{categoryLabel}</span></div>
        <div className="absolute top-3 right-3 chip"><Star className="w-3 h-3 fill-current" /> {Number(v.rating).toFixed(1)}</div>
      </div>
      <div className="p-4">
        <h3 className="font-display text-lg font-semibold text-white leading-tight mb-1 line-clamp-1">{v.name}</h3>
        <p className="text-xs text-muted-2 flex items-center gap-1 mb-3"><MapPin className="w-3 h-3" /> {v.city}</p>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-2">{category === "gym" ? "daily access" : category === "game_zone" ? "sessions from" : "day rate"}</div>
            <div className="font-display text-xl font-bold text-g">₹{Number(v.price_per_hour).toLocaleString()}<span className="text-xs text-muted font-normal">{priceUnit}</span></div>
            {category === "turf" && v.night_price_per_hour ? (
              <div className="text-[11px] text-muted-2">night ₹{Number(v.night_price_per_hour).toLocaleString()}/hr</div>
            ) : null}
          </div>
          <span className="btn-primary text-xs py-2 px-3">Book now</span>
        </div>
      </div>
    </Link>
  );
}