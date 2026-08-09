import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand";
import { ArrowRight } from "lucide-react";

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
  return (
    <div className="relative min-h-screen w-full bg-d0 flex flex-col items-center justify-center overflow-hidden px-6">
      {/* Noise / grain overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
          animation: "grain 8s steps(10) infinite",
        }}
      />

      {/* Soft radial glow behind logo */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full bg-g/5 blur-[120px]" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[60%] w-[260px] h-[260px] rounded-full bg-gold/5 blur-[100px]" />

      {/* Logo reveal */}
      <div className="relative flex flex-col items-center text-center z-10">
        <div className="relative mb-8" style={{ animation: "logo-reveal 1.4s cubic-bezier(0.22, 1, 0.36, 1) both" }}>
          {/* Expanding ring */}
          <span
            className="absolute inset-0 rounded-full border border-g/30"
            style={{ animation: "logo-ring 1.6s cubic-bezier(0.22, 1, 0.36, 1) both" }}
          />
          <span
            className="absolute inset-0 rounded-full border border-g/10"
            style={{ animation: "logo-ring 1.8s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both" }}
          />
          <BrandMark size="lg" className="relative z-10 h-28 w-28 animate-brand-pulse" />
        </div>

        {/* Wordmark */}
        <h1
          className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-white mb-4"
          style={{ animation: "text-fade-up 0.8s ease-out 0.9s both" }}
        >
          Play<span className="text-g">Den</span>
        </h1>

        {/* Tagline */}
        <p
          className="text-muted-2 text-base sm:text-lg max-w-md mb-10 leading-relaxed"
          style={{ animation: "text-fade-up 0.8s ease-out 1.1s both" }}
        >
          Discover live turf slots across Kasaragod. Book in seconds, play tonight.
        </p>

        {/* Single CTA */}
        <div style={{ animation: "text-fade-up 0.8s ease-out 1.3s both" }}>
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
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-xs uppercase tracking-[0.25em] text-muted"
        style={{ animation: "text-fade-up 0.8s ease-out 1.6s both" }}
      >
        Kasaragod, Kerala
      </div>
    </div>
  );
}
