import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { z } from "zod";
import { toast } from "sonner";
import logo from "@/assets/playden-logo.png.asset.json";

const searchSchema = z.object({ mode: z.enum(["login","register"]).default("login"), next: z.string().optional() });

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign in — PlayDen" },
    { name: "description", content: "Sign in or create an account to book venues on PlayDen." },
    { property: "og:title", content: "Sign in to PlayDen" },
    { property: "og:description", content: "Book premium sports venues." },
  ] }),
  validateSearch: (s) => searchSchema.parse(s),
  component: AuthPage,
});

function AuthPage() {
  const { mode, next } = Route.useSearch();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"customer" | "owner">("customer");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) nav({ to: next ?? "/dashboard", replace: true } as any); });
  }, [nav, next]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    try {
      if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: `${window.location.origin}${next ?? "/dashboard"}`,
            data: { full_name: name, phone, role },
          },
        });
        if (error) throw error;
        toast.success("Account created!");
        nav({ to: next ?? "/dashboard", replace: true } as any);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back!");
        nav({ to: next ?? "/dashboard", replace: true } as any);
      }
    } catch (err: any) {
      toast.error(err.message ?? "Auth failed");
    } finally { setLoading(false); }
  }

  async function signInGoogle() {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) return toast.error(String(result.error));
    if (result.redirected) return;
    nav({ to: next ?? "/dashboard", replace: true } as any);
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-16 bg-gradient-hero">
      <div className="card-surface p-8 w-full max-w-md animate-card-in">
        <div className="flex flex-col items-center mb-6">
          <img src={logo.url} alt="PlayDen" className="h-14 w-14 object-contain mb-2" />
          <h1 className="font-display text-3xl font-bold">{mode === "login" ? "Welcome back" : "Join PlayDen"}</h1>
          <p className="text-sm text-muted-2 mt-1">{mode === "login" ? "Sign in to your account" : "Book turfs. List venues."}</p>
        </div>

        <button onClick={signInGoogle} className="btn-ghost w-full justify-center mb-4">
          <svg className="w-4 h-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Continue with Google
        </button>
        <div className="flex items-center gap-3 my-4"><div className="flex-1 h-px bg-white/10" /><span className="text-xs text-muted-2">or email</span><div className="flex-1 h-px bg-white/10" /></div>

        <form onSubmit={submit} className="space-y-3">
          {mode === "register" && (
            <>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" required maxLength={100} className="input-dark" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" maxLength={20} className="input-dark" />
              <div className="grid grid-cols-2 gap-2">
                {(["customer","owner"] as const).map((r) => (
                  <button type="button" key={r} onClick={() => setRole(r)} className={`p-3 rounded-lg border text-sm font-medium capitalize transition ${role===r ? "border-g bg-g/10 text-g" : "border-white/10 text-muted-2"}`}>
                    {r === "customer" ? "Book venues" : "List venues"}
                  </button>
                ))}
              </div>
            </>
          )}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required className="input-dark" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required minLength={6} className="input-dark" />
          <button disabled={loading} type="submit" className="btn-primary w-full">{loading ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>

        <p className="text-center text-sm text-muted-2 mt-4">
          {mode === "login" ? "New to PlayDen?" : "Already have an account?"}{" "}
          <Link to="/auth" search={{ mode: mode === "login" ? "register" : "login", next }} className="text-g hover:underline">
            {mode === "login" ? "Create account" : "Sign in"}
          </Link>
        </p>
      </div>
    </div>
  );
}