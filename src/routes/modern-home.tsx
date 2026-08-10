import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand";
import { ArrowRight } from "lucide-react";
import turfNight from "@/assets/turf-night.jpg";

export const Route = createFileRoute("/modern-home")({
  head: () => ({
    meta: [
      { title: "PlayDen — Modern Home Demo" },
      { name: "description", content: "A demo of the modern PlayDen homepage experience." },
    ],
  }),
  component: ModernHomeDemo,
});

function ModernHomeDemo() {
  const word = "PlayDen".split("");
  return (
    <div className="relative min-h-screen w-full bg-d1 flex flex-col items-center justify-center overflow-hidden px-6">
      {/* Photographic base layer */}
      <img
        src={turfNight}
        alt="Floodlit turf at night in Kasaragod"
        width={1920}
        height={1088}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
        style={{ animation: "bg-reveal 2.4s cubic-bezier(0.22,1,0.36,1) both" }}
      />

      {/* Colour mix: deep teal → emerald → midnight, instead of pure black */}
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
      {/* Vignette for focus */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(75% 60% at 50% 50%, transparent 30%, rgba(3,8,12,0.85) 100%)" }}
      />

      {/* Noise / grain overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          animation: "grain 8s steps(10) infinite",
        }}
      />

      {/* Soft radial glow behind logo */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[460px] rounded-full bg-g/10 blur-[130px]" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[60%] w-[280px] h-[280px] rounded-full bg-gold/10 blur-[110px]" />

      {/* Logo reveal — crisp, premium, no fog */}
      <div className="relative flex flex-col items-center text-center z-10">
        <div className="relative mb-8" style={{ animation: "float-slow 6s ease-in-out 2s infinite" }}>
          {/* Single slow rotating accent ring — clean, technical */}
          <span
            className="absolute -inset-5 rounded-full border border-dashed border-g/30 pointer-events-none"
            style={{ animation: "logo-spin-ring 14s linear infinite" }}
          />
          {/* Subtle orbital dot */}
          <span
            className="absolute -inset-5 rounded-full pointer-events-none"
            style={{ animation: "logo-spin-ring 14s linear infinite reverse" }}
          >
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-g shadow-[0_0_8px_rgba(0,232,122,0.8)]" />
          </span>

          {/* Mark container — dark glass badge, crisp border, zero blur */}
          <div
            className="relative z-10 overflow-hidden rounded-2xl glass"
            style={{
              animation: "logo-card-reveal 1.2s cubic-bezier(0.22,1,0.36,1) both",
              boxShadow: "0 24px 60px -20px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.08)",
            }}
          >
            <div className="p-5">
              <BrandMark size="lg" className="h-28 w-28 !filter-none !drop-shadow-none" />
            </div>
            {/* Crisp light sweep across the badge */}
            <span
              className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              style={{ animation: "logo-shine 1.2s ease-out 1.1s both" }}
            />
            {/* Top edge highlight */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-g/40 to-transparent" />
          </div>
        </div>


        {/* Wordmark — letter by letter */}
        <h1
          className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-white mb-4 flex"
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

        {/* Accent rule */}
        <span
          className="mb-5 block h-px w-24 origin-left bg-gradient-to-r from-g via-gold to-transparent"
          style={{ animation: "line-grow 0.9s cubic-bezier(0.22,1,0.36,1) 1.5s both" }}
        />

        {/* Tagline */}
        <p
          className="text-muted-2 text-base sm:text-lg max-w-md mb-10 leading-relaxed"
          style={{ animation: "text-fade-up 0.8s ease-out 1.7s both" }}
        >
          Discover live turf slots across Kasaragod. Book in seconds, play tonight.
        </p>

        {/* Single CTA */}
        <div style={{ animation: "text-fade-up 0.8s ease-out 1.9s both" }}>
          <Link
            to="/browse"
            className="btn-primary text-base px-8 py-4 group"
          >
            Explore venues
            <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      {/* Bottom scroll hint — subtle */}
      <div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-xs uppercase tracking-[0.25em] text-muted z-10"
        style={{ animation: "text-fade-up 0.8s ease-out 2.2s both" }}
      >
        Kasaragod, Kerala
      </div>
    </div>
  );
}
