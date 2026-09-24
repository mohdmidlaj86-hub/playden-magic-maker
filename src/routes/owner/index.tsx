import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ownerSignIn } from "@/lib/venue-owner.functions";
import { BrandLockup } from "@/components/brand";
import { KeyRound, ArrowRight } from "lucide-react";
import { OWNER_CODE_KEY } from "@/lib/owner-session";

export const Route = createFileRoute("/owner/")({
  head: () => ({
    meta: [
      { title: "Venue Owner Access — PlayDen" },
      { name: "description", content: "Turf owners: enter your PlayDen invitation code to manage your venue, pricing, schedule and bookings." },
      { property: "og:title", content: "Venue Owner Access — PlayDen" },
      { property: "og:description", content: "Enter your invitation code to open your venue dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OwnerGate,
});

function OwnerGate() {
  const nav = useNavigate();
  const signIn = useServerFn(ownerSignIn);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const venue = await signIn({ data: { code } });
      localStorage.setItem(OWNER_CODE_KEY, code.trim().toUpperCase());
      nav({ to: "/owner/dashboard" });
    } catch {
      setError("That invitation code is not valid. Please check with the PlayDen team.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-16 bg-gradient-hero">
      <div className="w-full max-w-md">
        <div className="card-surface p-8 animate-card-in">
          <div className="flex flex-col items-center text-center mb-7">
            <BrandLockup size="lg" className="mb-4" />
            <span className="chip chip-gold mb-3">Venue owner</span>
            <h1 className="font-display text-3xl font-bold">Owner access</h1>
            <p className="text-sm text-muted-2 mt-2">Enter the invitation code shared with you by PlayDen.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="text-xs uppercase tracking-wider text-muted-2">Enter Invitation Code</span>
              <div className="relative mt-2">
                <KeyRound className="w-4 h-4 text-g absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={code}
                  onChange={(e) => { setCode(e.target.value); setError(null); }}
                  placeholder="PD-XXXXXXXX"
                  autoFocus
                  maxLength={40}
                  required
                  className="input-dark pl-9 font-mono tracking-[0.2em] uppercase text-center"
                />
              </div>
            </label>
            {error && <p className="text-sm text-red text-center">{error}</p>}
            <button disabled={busy} className="btn-primary w-full justify-center">
              {busy ? "Checking..." : <>Continue <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
        </div>
        <p className="text-center text-xs text-muted-2 mt-5">
          Playing instead? <Link to="/auth" search={{ mode: "login" }} className="text-g hover:underline">Player login</Link>
        </p>
      </div>
    </div>
  );
}
