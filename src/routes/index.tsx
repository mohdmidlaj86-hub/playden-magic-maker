import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listVenues, homeStats } from "@/lib/venues.functions";
import { VenueCard } from "@/components/venue-card";
import { ArrowRight, Zap, ShieldCheck, Clock } from "lucide-react";

const venuesQ = queryOptions({ queryKey: ["home-venues"], queryFn: () => listVenues() });
const statsQ = queryOptions({ queryKey: ["home-stats"], queryFn: () => homeStats() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PlayDen — Book Sports Venues Instantly" },
      { name: "description", content: "Discover and book premium turfs for cricket, football, badminton, tennis, and basketball. Real-time slot availability, instant confirmation." },
      { property: "og:title", content: "PlayDen — Book. Play. Win." },
      { property: "og:description", content: "Book premium sports venues with real-time slot availability." },
    ],
  }),
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(venuesQ);
    context.queryClient.ensureQueryData(statsQ);
  },
  component: Home,
});

const activities = [
  { name: "Cricket", icon: "🏏" },
  { name: "Football", icon: "⚽" },
  { name: "Badminton", icon: "🏸" },
  { name: "Tennis", icon: "🎾" },
  { name: "Basketball", icon: "🏀" },
];

function Home() {
  const { data: venues } = useSuspenseQuery(venuesQ);
  const { data: stats } = useSuspenseQuery(statsQ);
  const featured = venues.slice(0, 6);
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-hero">
        <div className="absolute top-20 left-10 w-80 h-80 rounded-full bg-g/20 blur-[100px] animate-float-y" />
        <div className="absolute bottom-0 right-10 w-96 h-96 rounded-full bg-gold/10 blur-[120px]" />
        <div className="relative max-w-7xl mx-auto px-6 pt-20 pb-24 sm:pt-28 sm:pb-32">
          <div className="flex justify-center mb-6 animate-fade-up">
            <span className="chip"><span className="w-2 h-2 rounded-full bg-g animate-pulse-dot" /> Live slots updating</span>
          </div>
          <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-bold text-center leading-[0.95] tracking-tight animate-fade-up">
            Book. Play. <span className="text-gradient-green">Win.</span>
          </h1>
          <p className="mt-6 max-w-2xl mx-auto text-center text-lg text-muted-2 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            India's fastest way to book premium turfs. Real-time slot availability, instant confirmation, zero hassle.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3 animate-fade-up" style={{ animationDelay: "0.2s" }}>
            <Link to="/browse" className="btn-primary">Explore venues <ArrowRight className="w-4 h-4" /></Link>
            <Link to="/auth" search={{ mode: "register" }} className="btn-ghost">List your venue</Link>
          </div>
          <div className="mt-16 grid grid-cols-3 gap-4 max-w-2xl mx-auto animate-fade-up" style={{ animationDelay: "0.3s" }}>
            {[
              { n: stats.venues, l: "Venues" },
              { n: stats.sports, l: "Sports" },
              { n: stats.cities, l: "Cities" },
            ].map((s) => (
              <div key={s.l} className="card-surface p-6 text-center">
                <div className="font-bebas text-4xl text-g">{s.n}+</div>
                <div className="text-xs uppercase tracking-wider text-muted-2 mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="flex items-end justify-between mb-8">
          <h2 className="font-display text-3xl sm:text-4xl font-bold">Pick your sport</h2>
          <Link to="/browse" className="text-sm text-g hover:underline">See all →</Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {activities.map((a) => (
            <Link key={a.name} to="/browse" search={{ sport: a.name }} className="card-surface p-6 flex flex-col items-center gap-3 hover:border-g/40 hover:-translate-y-1 transition-all group">
              <div className="text-5xl group-hover:scale-110 transition-transform">{a.icon}</div>
              <div className="font-display font-semibold text-white">{a.name}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="chip">Featured</span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">Top-rated venues</h2>
          </div>
          <Link to="/browse" className="text-sm text-g hover:underline">Browse all →</Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featured.map((v) => <VenueCard key={v.id} v={v} />)}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16">
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-center mb-12">How PlayDen works</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { i: Zap, t: "Find your venue", d: "Filter by sport, city, and price. See real photos, ratings, and amenities." },
            { i: Clock, t: "Pick your slot", d: "Live availability. Choose one or more hours. Pay 20% advance to lock it in." },
            { i: ShieldCheck, t: "Play worry-free", d: "Instant confirmation, easy cancellation, and verified venues only." },
          ].map((s, i) => (
            <div key={i} className="card-surface p-6 animate-card-in">
              <div className="w-12 h-12 rounded-xl bg-gradient-green flex items-center justify-center mb-4">
                <s.i className="w-6 h-6 text-d0" />
              </div>
              <h3 className="font-display text-xl font-semibold mb-2">{s.t}</h3>
              <p className="text-sm text-muted-2">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="card-surface p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-hero opacity-60" />
          <div className="relative">
            <h2 className="font-display text-4xl sm:text-5xl font-bold mb-4">Own a venue? Grow with us.</h2>
            <p className="text-muted-2 max-w-xl mx-auto mb-8">List once. Get bookings 24/7. Track revenue in real time.</p>
            <Link to="/auth" search={{ mode: "register" }} className="btn-primary">Become a partner <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
