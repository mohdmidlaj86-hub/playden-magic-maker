import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { BrandLink, BrandLockup, BrandMark } from "@/components/brand";
import { Toaster } from "sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-d0 px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-display font-bold text-gradient-green">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <p className="mt-2 text-sm text-muted-2">The page you're looking for doesn't exist or has been moved.</p>
        <div className="mt-6">
          <Link to="/" className="btn-primary">Go home</Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "PlayDen — Book. Play. Win." },
      { name: "description", content: "Book premium turfs and sports venues near you. Cricket, football, badminton, tennis, basketball — real-time slot availability and instant booking." },
      { name: "author", content: "PlayDen" },
      { property: "og:title", content: "PlayDen — Book. Play. Win." },
      { property: "og:description", content: "Book premium turfs and sports venues near you with real-time slot availability." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Cabinet+Grotesk:wght@400;500;700;800;900&family=JetBrains+Mono:wght@400;600&display=swap" },
      { rel: "stylesheet", href: "https://api.fontshare.com/v2/css?f[]=clash-display@400,500,600,700&display=swap" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/favicon.png" },
    ],
    scripts: [
      { src: "https://checkout.razorpay.com/v1/checkout.js", defer: true },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen flex flex-col bg-d0 text-text">
        <SiteNav />
        <div className="flex-1"><Outlet /></div>
        <SiteFooter />
      </div>
      <Toaster theme="dark" position="top-right" richColors />
    </QueryClientProvider>
  );
}

function SiteNav() {
  const [session, setSession] = useState<{ userId: string } | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ? { userId: data.session.user.id } : null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s ? { userId: s.user.id } : null));
    return () => sub.subscription.unsubscribe();
  }, []);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const linkCls = (p: string) => `px-3 py-2 text-sm font-medium transition-colors ${pathname === p ? "text-g" : "text-muted-2 hover:text-g"}`;
  return (
    <header className="sticky top-0 z-40 glass border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2">
          <img src={logo.url} alt="PlayDen" className="h-10 w-10 object-contain" />
          <span className="font-display text-xl font-bold tracking-tight text-white hidden sm:inline">PlayDen</span>
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          <Link to="/" className={linkCls("/")}>Home</Link>
          <Link to="/browse" className={linkCls("/browse")}>Browse</Link>
          <Link to="/about" className={linkCls("/about")}>About</Link>
          <Link to="/contact" className={linkCls("/contact")}>Contact</Link>
        </nav>
        <div className="flex items-center gap-2">
          {session ? (
            <>
              <Link to="/dashboard" className="btn-ghost text-sm py-2 px-3 hidden sm:inline-flex">Dashboard</Link>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }} className="btn-primary text-sm py-2 px-4">Sign out</button>
            </>
          ) : (
            <>
              <Link to="/auth" search={{ mode: "login" }} className="btn-ghost text-sm py-2 px-3">Sign in</Link>
              <Link to="/auth" search={{ mode: "register" }} className="btn-primary text-sm py-2 px-4">Get started</Link>
            </>
          )}
        </div>
      </div>
      <div className="md:hidden border-t border-white/5">
        <div className="max-w-7xl mx-auto flex justify-around py-2 text-xs">
          <Link to="/" className={linkCls("/")}>Home</Link>
          <Link to="/browse" className={linkCls("/browse")}>Browse</Link>
          <Link to="/about" className={linkCls("/about")}>About</Link>
          <Link to="/contact" className={linkCls("/contact")}>Contact</Link>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-d1 mt-20">
      <div className="max-w-7xl mx-auto px-6 py-12 grid gap-8 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <img src={logo.url} alt="PlayDen" className="h-10 w-10 object-contain" />
            <span className="font-display text-xl font-bold text-white">PlayDen</span>
          </div>
          <p className="text-sm text-muted-2 max-w-xs">Book. Play. Win. India's fastest way to book premium sports venues.</p>
        </div>
        <div>
          <h4 className="font-display text-sm uppercase tracking-wider text-white mb-3">Explore</h4>
          <ul className="space-y-2 text-sm text-muted-2">
            <li><Link to="/browse" className="hover:text-g">Browse venues</Link></li>
            <li><Link to="/about" className="hover:text-g">About us</Link></li>
            <li><Link to="/contact" className="hover:text-g">Contact</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-display text-sm uppercase tracking-wider text-white mb-3">For owners</h4>
          <ul className="space-y-2 text-sm text-muted-2">
            <li><Link to="/auth" search={{ mode: "register" }} className="hover:text-g">List your venue</Link></li>
            <li><Link to="/dashboard" className="hover:text-g">Owner dashboard</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-display text-sm uppercase tracking-wider text-white mb-3">Legal</h4>
          <ul className="space-y-2 text-sm text-muted-2">
            <li><Link to="/privacy" className="hover:text-g">Privacy Policy</Link></li>
            <li><Link to="/terms" className="hover:text-g">Terms & Conditions</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5 py-4 text-center text-xs text-muted">© {new Date().getFullYear()} PlayDen. All rights reserved.</div>
    </footer>
  );
}
