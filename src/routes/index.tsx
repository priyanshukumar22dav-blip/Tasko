import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { ArrowRight, CheckCircle2, Users, LayoutDashboard, Shield } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Tessera — Calm team task management" },
      { name: "description", content: "Plan projects, assign work, and track progress with quiet clarity." },
    ],
  }),
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Soft hero glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[600px]"
        style={{ background: "var(--gradient-hero)" }}
      />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-md bg-foreground" />
          <span className="text-lg font-medium tracking-tight">Tessera</span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#how" className="hover:text-foreground transition-colors">How it works</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" asChild><Link to="/login">Sign in</Link></Button>
          <Button asChild><Link to="/login" search={{ mode: "signup" }}>Get started</Link></Button>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-6">
        {/* Hero */}
        <section className="pt-20 pb-28 text-center md:pt-32 md:pb-40">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Quietly powerful project management
          </div>
          <h1
            className="mx-auto max-w-3xl text-5xl leading-[1.05] tracking-tight md:text-7xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Work that flows.
            <br />
            <span className="text-muted-foreground">Teams that focus.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base text-muted-foreground md:text-lg">
            Tessera gives managers a calm command center and gives teammates a clear list of what's next. No noise. No clutter.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" asChild className="group">
              <Link to="/login" search={{ mode: "signup" }}>
                Start for free <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <Link to="/login">I have an account</Link>
            </Button>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="grid gap-8 border-t border-border py-24 md:grid-cols-3 md:gap-12">
          {[
            { icon: LayoutDashboard, title: "A dashboard, not a dossier", body: "See what's overdue, in progress, and shipped — at a glance, without scrolling." },
            { icon: Users, title: "Clear roles, real boundaries", body: "Managers plan and assign. Members focus on what's theirs. Permissions enforced everywhere." },
            { icon: CheckCircle2, title: "Status that updates itself", body: "Members move tasks forward; managers see progress live. No status meetings required." },
          ].map((f) => (
            <div key={f.title} className="space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-foreground">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-medium">{f.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>

        {/* How it works */}
        <section id="how" className="border-t border-border py-24">
          <h2
            className="max-w-2xl text-3xl tracking-tight md:text-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Three steps to a calmer week.
          </h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              { n: "01", t: "Create a project", b: "Sign up as a manager and spin up your first project in seconds." },
              { n: "02", t: "Invite your team", b: "Add teammates by email — they get a member account with their own view." },
              { n: "03", t: "Assign and ship", b: "Create tasks, set priorities and due dates, and watch progress flow in." },
            ].map((s) => (
              <div key={s.n} className="space-y-2">
                <div className="text-sm tracking-wider text-accent">{s.n}</div>
                <h3 className="text-xl font-medium">{s.t}</h3>
                <p className="text-sm text-muted-foreground">{s.b}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border py-24 text-center">
          <Shield className="mx-auto mb-6 h-6 w-6 text-muted-foreground" />
          <h2
            className="mx-auto max-w-2xl text-3xl tracking-tight md:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Bring your team aboard.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">
            Free to start. Role-based access built in. Your data, properly secured.
          </p>
          <Button size="lg" className="mt-8" asChild>
            <Link to="/login" search={{ mode: "signup" }}>Create your account</Link>
          </Button>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-8 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Tessera</span>
          <span>Crafted with care.</span>
        </div>
      </footer>
    </div>
  );
}
