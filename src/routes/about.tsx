import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [
    { title: "About PlayDen" },
    { name: "description", content: "PlayDen is India's fastest way to book premium sports venues. Real-time slots, instant confirmation." },
    { property: "og:title", content: "About PlayDen" },
    { property: "og:description", content: "Making sports accessible to everyone, one booking at a time." },
  ] }),
  component: About,
});

function About() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-16">
      <h1 className="font-display text-5xl font-bold mb-6">About <span className="text-gradient-green">PlayDen</span></h1>
      <p className="text-lg text-muted-2 mb-6">PlayDen exists to make playing sports as easy as ordering food. No calls. No haggling. No guesswork. Just tap, book, and play.</p>
      <div className="grid md:grid-cols-3 gap-6 mt-12">
        {[
          { n: "500+", l: "Venues onboarded" },
          { n: "50k+", l: "Games played" },
          { n: "4.8★", l: "Average rating" },
        ].map((s) => (
          <div key={s.l} className="card-surface p-6 text-center"><div className="font-bebas text-4xl text-g">{s.n}</div><div className="text-sm text-muted-2 mt-1">{s.l}</div></div>
        ))}
      </div>
      <div className="mt-12 space-y-6 text-muted-2 leading-relaxed">
        <div>
          <h2 className="font-display text-2xl font-bold text-white mb-2">Our mission</h2>
          <p>Make sports accessible to everyone in India. Whether you're chasing pro leagues or just kicking a ball with mates, we get you on the field faster.</p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold text-white mb-2">For venue owners</h2>
          <p>Turn empty hours into revenue. Zero-friction listing, live calendar, and payments handled end-to-end.</p>
        </div>
      </div>
    </div>
  );
}