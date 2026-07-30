import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [
    { title: "Terms & Conditions — PlayDen" },
    { name: "description", content: "PlayDen's terms of service for customers and venue owners." },
    { property: "og:title", content: "PlayDen Terms & Conditions" },
    { property: "og:description", content: "Terms of service." },
  ] }),
  component: () => (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl font-bold mb-6">Terms & Conditions</h1>
      <div className="space-y-4 text-muted-2 leading-relaxed">
        <p>By using PlayDen you agree to these terms.</p>
        <h2 className="text-white font-display text-xl mt-6">Bookings</h2>
        <p>All bookings are subject to venue availability. A 20% advance is required to confirm a slot. Balance is paid at the venue.</p>
        <h2 className="text-white font-display text-xl mt-6">Cancellations</h2>
        <p>You may cancel a booking up to 4 hours before start time for a full advance refund. After that, the advance is non-refundable.</p>
        <h2 className="text-white font-display text-xl mt-6">Venue owners</h2>
        <p>Owners are responsible for accurate listings and honouring confirmed bookings.</p>
        <h2 className="text-white font-display text-xl mt-6">Conduct</h2>
        <p>Users must not damage venues or harass staff. PlayDen reserves the right to suspend accounts.</p>
      </div>
    </div>
  ),
});