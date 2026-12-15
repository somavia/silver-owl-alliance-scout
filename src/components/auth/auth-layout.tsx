import { ArrowLeft, LockKeyhole, ShieldCheck, UserRoundCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { OwlMark } from "@/components/owl-mark";

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthLayout({ eyebrow, title, description, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80 bg-card/80">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <Link
            to="/"
            aria-label="Owls Nest home"
            className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <OwlMark className="size-11 shrink-0 text-primary" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold tracking-[-0.03em]">
                Owls Nest
              </span>
              <span className="block truncate font-mono text-[9px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                Silver Owl Robotics
              </span>
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-20 lg:px-10 lg:py-20">
        <aside className="hidden lg:block">
          <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
            Secure account access
          </p>
          <h2 className="mt-4 max-w-md font-display text-5xl leading-[1.05] font-bold tracking-[-0.05em] text-balance">
            One account for every tournament ahead.
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
            Your Owls Nest identity stays separate from your permissions, so access remains clear
            and controlled.
          </p>
          <div className="mt-10 space-y-5">
            {[
              {
                icon: LockKeyhole,
                title: "Protected workspace",
                text: "Application pages open only after Supabase confirms your session.",
              },
              {
                icon: UserRoundCheck,
                title: "Automatic scout profile",
                text: "Registration uses the existing database trigger—never a second signup path.",
              },
              {
                icon: ShieldCheck,
                title: "No self-selected roles",
                text: "Coach permissions remain in protected role records and cannot be chosen here.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                  <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold">{item.title}</h3>
                    <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <section className="mx-auto w-full max-w-lg rounded-[1.75rem] border border-border bg-card p-6 shadow-float sm:p-9">
          <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.045em] text-balance sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
        </section>
      </main>
    </div>
  );
}
