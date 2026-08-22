import { Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand";
import { ArrowRight } from "lucide-react";
import turfNight from "@/assets/turf-night.jpg";

export function ModernHero({ stats }: { stats?: { venues: number; sports: number; cities: number } }) {
  const word = "PlayDen".split("");
  return (
    <section className="relative min-h-[92vh] w-full bg-d1 flex flex-col items-center justify-center overflow-hidden px-6">
      <img
        src={turfNight}
        alt="Floodlit turf at night in Kasaragod"
        width={1920}
        height={1088}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
        style={{ animation: "bg-reveal 2.4s cubic-bezier(0.22,1,0.36,1) both" }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 15%, rgba(0,232,122,0.16) 0%, rgba(4,26,26,0.55) 38%, rgba(6,14,22,0.92) 72%, #06111a 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 mix-blend-soft-light opacity-70"
        style={{
          background:
            "linear-gradient(160deg, rgba(0,232,122,0.20) 0%, rgba(13,21,32,0) 45%, rgba(245,197,24,0.14) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(75% 60% at 50% 50%, transparent 30%, rgba(3,8,12,0.85) 100%)" }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          animation: "grain 8s steps(10) infinite",
        }}
      />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[460px] rounded-full bg-g/10 blur-[130px]" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[60%] w-[280px] h-[280px] rounded-full bg-gold/10 blur-[110px]" />

      <div className="relative flex flex-col items-center text-center z-10 w-full max-w-md sm:max-w-xl">
        <div className="relative mb-7 sm:mb-8" style={{ animation: "float-slow 6s ease-in-out 2s infinite" }}>
          <div
            className="relative z-10 flex items-center justify-center p-3 sm:p-4"
            style={{ animation: "logo-card-reveal 1.2s cubic-bezier(0.22,1,0.36,1) both" }}
          >
            <BrandMark size="lg" className="h-20 w-20 sm:h-28 sm:w-28 drop-shadow-[0_8px_28px_rgba(0,232,122,0.35)]" />
          </div>
        </div>

        <h1
          className="font-display text-[13vw] leading-none sm:text-7xl font-bold tracking-tight text-white mb-4 flex justify-center"
          style={{ perspective: "600px" }}
        >
          {word.map((ch, i) => (
            <span
              key={i}
              className={i >= 4 ? "text-g inline-block" : "inline-block"}
              style={{ animation: `letter-in 0.7s cubic-bezier(0.22,1,0.36,1) ${1 + i * 0.07}s both` }}
            >
              {ch}
            </span>
          ))}
        </h1>

        <span
          className="mb-5 block h-px w-20 sm:w-24 origin-left bg-gradient-to-r from-g via-gold to-transparent"
          style={{ animation: "line-grow 0.9s cubic-bezier(0.22,1,0.36,1) 1.5s both" }}
        />

        <p
          className="text-muted-2 text-sm sm:text-lg max-w-xs sm:max-w-md mx-auto mb-8 sm:mb-10 leading-relaxed text-balance"
          style={{ animation: "text-fade-up 0.8s ease-out 1.7s both" }}
        >
          Discover live turf slots across Kasaragod. Book in seconds, play tonight.
        </p>

        <div style={{ animation: "text-fade-up 0.8s ease-out 1.9s both" }}>
          <Link to="/browse" className="btn-primary text-base px-8 py-4 group">
            Explore venues
            <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>

        {stats && (
          <div
            className="mt-12 grid grid-cols-3 gap-3 w-full max-w-md"
            style={{ animation: "text-fade-up 0.8s ease-out 2.1s both" }}
          >
            {[
              { n: stats.venues, l: "Venues" },
              { n: stats.sports, l: "Sports" },
              { n: stats.cities, l: "Areas" },
            ].map((s) => (
              <div key={s.l} className="card-surface p-4 text-center">
                <div className="font-bebas text-3xl text-g">{s.n}+</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-2 mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-xs uppercase tracking-[0.25em] text-muted z-10"
        style={{ animation: "text-fade-up 0.8s ease-out 2.2s both" }}
      >
        Kasaragod, Kerala
      </div>
    </section>
  );
}
