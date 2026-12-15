import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Check,
  Eye,
  Home,
  ListOrdered,
  LockKeyhole,
  MousePointer2,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { AuthEntryLink } from "@/components/auth/auth-entry-link";
import { OwlMark } from "@/components/owl-mark";
import { buildStages } from "@/lib/stages";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Owls Nest | Silver Owl Robotics" },
      {
        name: "description",
        content:
          "Silver Owl Robotics' mobile-first foundation for VEX tournament scouting, team intelligence, and alliance selection.",
      },
      { property: "og:title", content: "Owls Nest | Silver Owl Robotics" },
      {
        property: "og:description",
        content: "A focused tournament-day workspace, built one deliberate stage at a time.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const navigation = [
  { label: "Overview", href: "#overview", icon: Home },
  { label: "Build plan", href: "#roadmap", icon: ListOrdered },
  { label: "Principles", href: "#principles", icon: ShieldCheck },
];

const principles = [
  {
    title: "Mobile at the match",
    description:
      "Readable at a glance and comfortable to use from the stands, the pit, or a crowded table.",
    icon: Smartphone,
  },
  {
    title: "Less typing, more seeing",
    description:
      "Large touch targets and clear choices will keep attention on the robots, not the interface.",
    icon: MousePointer2,
  },
  {
    title: "Only what is real",
    description:
      "No invented teams, sample match results, or misleading live states. Every workflow earns its place.",
    icon: Eye,
  },
];

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <a
            href="#overview"
            aria-label="Owls Nest overview"
            className="group flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <OwlMark className="size-11 shrink-0 text-primary transition-transform duration-300 group-hover:-rotate-3" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold tracking-[-0.03em]">
                Owls Nest
              </span>
              <span className="block truncate font-mono text-[9px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                Silver Owl Robotics
              </span>
            </span>
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold lg:flex">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              Stage 00 · Foundation
            </div>
            <AuthEntryLink />
          </div>
        </div>
      </header>

      <main className="pb-28 md:pb-0">
        <section
          id="overview"
          className="relative scroll-mt-24 overflow-hidden border-b border-border"
        >
          <div
            className="field-grid pointer-events-none absolute inset-0 opacity-70"
            aria-hidden="true"
          />
          <div className="hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />

          <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16 lg:px-10 lg:py-24">
            <div className="max-w-2xl">
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-card/80 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-primary uppercase shadow-xs backdrop-blur">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                VEX tournament operations
              </div>

              <h1 className="text-balance font-display text-[2.75rem] leading-[0.98] font-bold tracking-[-0.055em] sm:text-6xl lg:text-[4.6rem]">
                From first match
                <span className="mt-2 block text-primary">to final pick.</span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                A focused workspace for Silver Owl Robotics to scout with purpose, understand every
                team, and choose alliances with confidence.
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#roadmap"
                  className="inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-card transition-all hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  Explore the build plan
                  <ArrowDown className="size-4" aria-hidden="true" />
                </a>
                <a
                  href="#principles"
                  className="inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-border bg-card px-6 text-sm font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  Our design principles
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              </div>

              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <Check className="size-4 text-primary" aria-hidden="true" /> Mobile-first
                </span>
                <span className="inline-flex items-center gap-2">
                  <Check className="size-4 text-primary" aria-hidden="true" /> Purpose-built
                </span>
                <span className="inline-flex items-center gap-2">
                  <Check className="size-4 text-primary" aria-hidden="true" /> No placeholder data
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-lg lg:mx-0">
              <div
                className="absolute -inset-4 -rotate-2 rounded-[2rem] border border-primary/10 bg-secondary/50"
                aria-hidden="true"
              />
              <article className="relative overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-float">
                <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                      <CalendarDays className="size-4" aria-hidden="true" />
                    </span>
                    <h2 className="truncate font-display text-sm font-bold">
                      Tournament workspace
                    </h2>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 font-mono text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Not connected
                  </span>
                </div>

                <div className="px-6 py-10 text-center sm:px-10 sm:py-12">
                  <div className="relative mx-auto grid size-20 place-items-center rounded-3xl border border-primary/10 bg-surface-tint text-primary">
                    <CalendarDays className="size-8" strokeWidth={1.6} aria-hidden="true" />
                    <span className="absolute -right-2 -bottom-2 grid size-8 place-items-center rounded-xl border-4 border-card bg-primary text-primary-foreground">
                      <LockKeyhole className="size-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-bold tracking-[-0.035em]">
                    Your event starts here
                  </h3>
                  <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                    Tournament setup arrives in Stage 01. This space will become the command center
                    for your event.
                  </p>
                  <div className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-border bg-muted/50 px-4 text-xs font-semibold text-muted-foreground">
                    <LockKeyhole className="size-3.5" aria-hidden="true" />
                    Unlocks with tournament management
                  </div>
                </div>

                <div className="grid grid-cols-3 border-t border-border bg-muted/35 px-2 py-4 text-center">
                  {["Scout", "Understand", "Select"].map((label, index) => (
                    <div key={label} className="relative px-1">
                      {index > 0 ? (
                        <span
                          className="absolute top-1 left-0 h-7 w-px bg-border"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="block font-mono text-[9px] text-muted-foreground">
                        0{index + 2}
                      </span>
                      <span className="mt-1 block text-[11px] font-bold sm:text-xs">{label}</span>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="roadmap" className="scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
              <div>
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
                  The build plan
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.045em] text-balance sm:text-4xl">
                  Five focused stages. One connected workflow.
                </h2>
              </div>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground lg:justify-self-end lg:text-base lg:leading-7">
                Each stage builds on the last, so every tool has a clear purpose and reliable
                information behind it.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {buildStages.map((stage) => {
                const Icon = stage.icon;
                const isNext = stage.status === "Up next";

                return (
                  <article
                    key={stage.number}
                    className={`relative flex min-h-64 flex-col overflow-hidden rounded-3xl border p-5 transition-transform duration-300 hover:-translate-y-1 ${
                      isNext ? "border-primary/30 bg-card shadow-card" : "border-border bg-card/75"
                    }`}
                  >
                    {isNext ? (
                      <div className="absolute inset-x-0 top-0 h-1 bg-accent" aria-hidden="true" />
                    ) : null}
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`grid size-11 place-items-center rounded-2xl ${isNext ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"}`}
                      >
                        <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 font-mono text-[9px] font-semibold tracking-wide uppercase ${isNext ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {stage.status}
                      </span>
                    </div>
                    <p className="mt-6 font-mono text-[10px] font-semibold text-muted-foreground">
                      STAGE {stage.number}
                    </p>
                    <h3 className="mt-2 font-display text-lg leading-6 font-bold tracking-[-0.025em]">
                      {stage.title}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                      {stage.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="principles" className="scroll-mt-24 px-5 pt-2 pb-16 sm:px-8 sm:pb-20 lg:px-10">
          <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-primary/10 bg-surface-tint">
            <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[0.8fr_1.2fr] lg:p-12">
              <div>
                <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
                  <ShieldCheck className="size-5" aria-hidden="true" />
                </span>
                <p className="mt-7 font-mono text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
                  Built on purpose
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.045em] text-balance">
                  Designed for the pace of tournament day.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
                  The foundation stays simple: reduce friction, communicate clearly, and never
                  confuse a placeholder with real intelligence.
                </p>
              </div>

              <div className="grid gap-3">
                {principles.map((principle) => {
                  const Icon = principle.icon;

                  return (
                    <article
                      key={principle.title}
                      className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl border border-border/80 bg-card p-5 shadow-xs"
                    >
                      <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
                        <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold tracking-[-0.02em]">
                          {principle.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                          {principle.description}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="hidden border-t border-border md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-8 py-8 lg:px-10">
          <div className="flex items-center gap-3">
            <OwlMark className="size-8 text-primary" />
            <div>
              <p className="font-display text-sm font-bold">Owls Nest</p>
              <p className="text-xs text-muted-foreground">Silver Owl Robotics</p>
            </div>
          </div>
          <p className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
            Foundation · Stage 00
          </p>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 px-3 pt-2 shadow-float backdrop-blur-xl md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          {navigation.map((item, index) => {
            const Icon = item.icon;

            return (
              <a
                key={item.href}
                href={item.href}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  index === 0
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-5" strokeWidth={1.9} aria-hidden="true" />
                {item.label}
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
