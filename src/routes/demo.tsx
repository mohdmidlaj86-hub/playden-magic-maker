import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "PlayDen Demo — Light Green Homepage" },
      { name: "description", content: "Clean, minimal light-green homepage demo for PlayDen." },
    ],
  }),
  component: DemoHome,
});

function DemoHome() {
  return (
    <div className="min-h-screen bg-[#059669] text-white flex flex-col items-center justify-center px-6 py-20">
      <div className="max-w-3xl text-center">
        <p className="text-sm sm:text-base font-medium tracking-widest uppercase opacity-90 mb-4">
          Kasaragod, Kerala
        </p>
        <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tight leading-[0.95] mb-6">
          Book. Play. Win.
        </h1>
        <p className="text-lg sm:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed mb-10">
          Discover and book premium sports turfs near you. Simple, fast, and hassle-free.
        </p>
        <Link
          to="/browse"
          className="inline-flex items-center gap-2 bg-white text-[#059669] font-bold text-base sm:text-lg px-8 py-4 rounded-xl shadow-lg hover:bg-white/90 transition-colors"
        >
          Explore venues <ArrowRight className="w-5 h-5" />
        </Link>
      </div>
    </div>
  );
}
