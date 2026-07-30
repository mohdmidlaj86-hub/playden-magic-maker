import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [
    { title: "Privacy Policy — PlayDen" },
    { name: "description", content: "How PlayDen collects, uses, and protects your personal information." },
    { property: "og:title", content: "PlayDen Privacy Policy" },
    { property: "og:description", content: "How we protect your data." },
  ] }),
  component: () => (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl font-bold mb-6">Privacy Policy</h1>
      <p className="text-muted-2">Last updated: {new Date().toLocaleDateString()}</p>
      <div className="space-y-4 text-muted-2 mt-6 leading-relaxed">
        <p>PlayDen respects your privacy. We collect only what's necessary to run your bookings: your name, email, phone, and booking history.</p>
        <h2 className="text-white font-display text-xl mt-6">What we collect</h2>
        <p>Account info, booking details, and payment references (never card numbers). Card payments are processed by Razorpay.</p>
        <h2 className="text-white font-display text-xl mt-6">How we use it</h2>
        <p>To confirm bookings, notify you of updates, and improve the service. We do not sell your data.</p>
        <h2 className="text-white font-display text-xl mt-6">Your rights</h2>
        <p>You can request deletion of your account and data at any time by emailing hello@playden.in.</p>
      </div>
    </div>
  ),
});