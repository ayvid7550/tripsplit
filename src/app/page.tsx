import { Suspense } from "react";
import { joinTripAction } from "@/app/actions/trips";
import SubmitButton from "@/components/SubmitButton";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import Coin from "@/components/ui/Coin";
import GlobeArc from "@/components/ui/GlobeArc";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import { buttonClasses } from "@/components/ui/Button";
import { inputClass, labelClass } from "@/components/ui/form";
import {
  IconAnalysis,
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconExpenses,
  IconRoute,
  IconUsers,
} from "@/components/ui/icons";
import Link from "next/link";

const FEATURES = [
  {
    title: "Routes with a spine",
    body: "Multi-stop itineraries with a travel mode for every leg — train, cab, bus, flight and more. Reorder stops without redoing the maths.",
    icon: <IconRoute className="h-5 w-5" />,
    link: { href: "#how-it-works", label: "Plan the route" },
  },
  {
    title: "Late joiners, handled",
    body: "People can join late or leave early. Expenses only include them for the days they were actually there — admins can override when needed.",
    icon: <IconUsers className="h-5 w-5" />,
    link: { href: "#join", label: "Join with a code" },
  },
  {
    title: "Cent-exact splits",
    body: "Equal or exact shares, rounded so every split still adds up to the total. Every rupee is accounted for, every time.",
    icon: <IconExpenses className="h-5 w-5" />,
    link: { href: "/demo", label: "See it in the demo" },
  },
  {
    title: "A settlement, not a spreadsheet",
    body: "Live balances, category insight and the fewest possible payments to settle up — with UPI links when someone is ready to pay.",
    icon: <IconAnalysis className="h-5 w-5" />,
    link: { href: "/demo", label: "Open analysis" },
  },
];

const STEPS = [
  {
    n: "01",
    title: "Plan",
    body: "Create a trip, share the join code, and stack up stops with a travel mode for each leg.",
    icon: <IconRoute className="h-5 w-5" />,
  },
  {
    n: "02",
    title: "Track",
    body: "Log shared expenses in a few taps. Equal splits or exact amounts — everyone sees live balances.",
    icon: <IconExpenses className="h-5 w-5" />,
  },
  {
    n: "03",
    title: "Settle",
    body: "At the end, TripSplit turns the balances into the fewest payments needed. Pay by UPI, mark it done.",
    icon: <IconCheck className="h-5 w-5" />,
  },
];

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="overflow-hidden">
      {/* ---------------------------------------------------------------- hero */}
      <section className="relative border-b border-line">
        <div
          aria-hidden
          className="blob absolute -right-44 -top-40 h-[30rem] w-[30rem] opacity-80"
        />
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:pt-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-4 lg:pb-24 lg:pt-16">
          <div>
            <div className="hero-rise">
              <Badge variant="outline" dot>
                Group trips, minus the money drama
              </Badge>
            </div>

            <h1 className="mt-5 font-display text-[clamp(2.85rem,10.5vw,5.4rem)] leading-[1.01] tracking-[-0.015em] text-ink">
              <span className="hero-rise block" style={{ animationDelay: "40ms" }}>
                Plan the trip.
              </span>
              <span className="hero-rise block" style={{ animationDelay: "110ms" }}>
                Split the bill.
              </span>
              <span
                className="hero-rise block"
                style={{ animationDelay: "180ms" }}
              >
                <span className="relative inline-block">
                  <span className="italic text-cobalt">Settle</span>
                  <span
                    aria-hidden
                    className="absolute -bottom-0.5 left-0 h-1.5 w-full rounded-full bg-lime sm:h-2"
                  />
                </span>{" "}
                <span className="font-sans text-[0.62em] font-extrabold tracking-tight">
                  together.
                </span>
              </span>
            </h1>

            <p
              className="hero-rise mt-5 max-w-xl text-[15px] leading-relaxed text-muted sm:text-lg"
              style={{ animationDelay: "240ms" }}
            >
              TripSplit is the collaborative trip planner with multi-stop
              routes, fair splits for late joiners and early leavers, and a
              minimal settlement plan at the end. No spreadsheets, no awkward
              reminders.
            </p>

            <div
              className="hero-rise mt-7 flex flex-col gap-3 sm:flex-row"
              style={{ animationDelay: "300ms" }}
            >
              <Link
                href="/demo"
                prefetch={false}
                className={buttonClasses({ size: "lg" })}
              >
                Explore the demo trip
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/trips/new"
                className={buttonClasses({
                  variant: "secondary",
                  size: "lg",
                })}
              >
                Create a trip
              </Link>
            </div>

            <ul
              className="hero-rise mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted"
              style={{ animationDelay: "360ms" }}
            >
              {[
                "Multi-stop routes",
                "Late joiners welcome",
                "Cent-exact splits",
                "Minimal settlement",
              ].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lime" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* 3D coin + globe accent */}
          <div
            className="hero-scale relative mx-auto flex w-full max-w-sm items-center justify-center py-6 lg:max-w-none lg:py-2"
            style={{ animationDelay: "200ms" }}
          >
            <GlobeArc className="absolute h-64 w-64 opacity-80 sm:h-80 sm:w-80 lg:h-[23rem] lg:w-[23rem]" />
            <div
              aria-hidden
              className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cobalt/15 sm:h-72 sm:w-72"
            />
            <Coin className="relative w-40 sm:w-52 lg:w-60" />
            <span className="absolute -bottom-1 left-0 rounded-full border border-line bg-surface/95 px-3 py-1.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur sm:left-4">
              ₹ settled in 3 taps
            </span>
            <span className="absolute right-0 top-0 rounded-full bg-lime px-3 py-1.5 text-[11px] font-bold text-lime-ink shadow-[0_8px_20px_-12px_rgba(10,11,15,0.5)] sm:right-2">
              No awkward math
            </span>
          </div>
        </div>

        <dl className="mx-auto grid w-full max-w-6xl grid-cols-3 divide-x divide-line border-t border-line px-4">
          {[
            { label: "Route legs", value: "Any mode" },
            { label: "Splits", value: "Cent-exact" },
            { label: "Settlement", value: "≤ n−1 pays" },
          ].map((item) => (
            <div key={item.label} className="px-3 py-4 sm:px-5">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                {item.label}
              </dt>
              <dd className="mt-0.5 font-display text-xl tracking-tight text-ink sm:text-2xl">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* -------------------------------------------------------- how it works */}
      <section
        id="how-it-works"
        className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:py-20"
      >
        <Reveal>
          <SectionHeading
            align="center"
            eyebrow="How it works"
            title={
              <>
                Three steps,{" "}
                <span className="italic text-cobalt">zero drama.</span>
              </>
            }
            description="Plan the route, track what everyone spends, then settle in one clean pass. The maths is deterministic code — never a guess."
          />
        </Reveal>

        <div className="relative mt-10 grid gap-4 md:grid-cols-3">
          <div
            aria-hidden
            className="absolute left-[16%] right-[16%] top-9 hidden h-px bg-line md:block"
          />
          {STEPS.map((step, index) => (
            <Reveal key={step.n} delay={index * 90}>
              <Card className="relative h-full p-6" interactive>
                <div className="flex items-center justify-between">
                  <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-cobalt/20 bg-canvas font-display text-lg text-cobalt">
                    {step.n}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cobalt-tint text-cobalt">
                    {step.icon}
                  </span>
                </div>
                <h3 className="mt-5 font-sans text-xl font-bold tracking-tight text-ink">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {step.body}
                </p>
                <span
                  aria-hidden
                  className="mt-5 block h-px w-10 bg-cobalt/40"
                />
                {index === 2 ? (
                  <span
                    aria-hidden
                    className="absolute right-5 top-0 h-8 w-8 -translate-y-1/2 rounded-full border-[6px] border-canvas bg-lime"
                  />
                ) : null}
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ features */}
      <section className="border-y border-line bg-surface/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-20">
          <Reveal>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <SectionHeading
                eyebrow="Built for the group chat"
                title={
                  <>
                    Everything the group needs,{" "}
                    <span className="italic text-cobalt">nothing it doesn&apos;t.</span>
                  </>
                }
              />
              <Link
                href="/demo"
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-cobalt hover:underline"
              >
                See a real trip
                <IconArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 70}>
                <Card
                  interactive
                  variant={index === 0 ? "dark" : "plain"}
                  className="group h-full p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className={
                        index === 0
                          ? "flex h-11 w-11 items-center justify-center rounded-2xl bg-lime text-lime-ink"
                          : "flex h-11 w-11 items-center justify-center rounded-2xl bg-cobalt-tint text-cobalt"
                      }
                    >
                      {feature.icon}
                    </span>
                    <span
                      className={
                        index === 0
                          ? "font-display text-2xl text-canvas/30"
                          : "font-display text-2xl text-muted/30"
                      }
                    >
                      0{index + 1}
                    </span>
                  </div>
                  <h3
                    className={
                      index === 0
                        ? "mt-5 font-sans text-xl font-bold tracking-tight text-canvas"
                        : "mt-5 font-sans text-xl font-bold tracking-tight text-ink"
                    }
                  >
                    {feature.title}
                  </h3>
                  <p
                    className={
                      index === 0
                        ? "mt-1.5 text-sm leading-relaxed text-canvas/80"
                        : "mt-1.5 text-sm leading-relaxed text-muted"
                    }
                  >
                    {feature.body}
                  </p>
                  <Link
                    href={feature.link.href}
                    prefetch={false}
                    className={
                      index === 0
                        ? "mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-lime"
                        : "mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-cobalt"
                    }
                  >
                    {feature.link.label}
                    <IconArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none" />
                  </Link>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- join */}
      <section
        id="join"
        className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:py-20"
      >
        <Suspense fallback={null}>
          <JoinSection searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}

async function JoinSection({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <Reveal>
      <Card variant="dark" className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute -right-24 -top-24 h-64 w-64 rounded-full border border-canvas/10"
        />
        <div
          aria-hidden
          className="absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-cobalt/40 blur-3xl"
        />
        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_0.9fr] lg:items-center">
          <div>
            <p className="rule-dot text-[11px] font-semibold uppercase tracking-[0.2em] text-canvas/80">
              Have a code?
            </p>
            <h2 className="mt-3 font-display text-[clamp(2.2rem,6vw,3.5rem)] leading-[1.05] text-canvas">
              Jump into a{" "}
              <span className="italic text-lime">trip.</span>
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-canvas/80">
              Enter the join code your friend shared and add your name. No
              signup, no password — you can log expenses straight away.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {["Late joiners welcome", "Early leavers handled"].map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-canvas/20 bg-canvas/10 px-2.5 py-0.5 text-[11px] font-semibold text-canvas"
                >
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lime" />
                  {label}
                </span>
              ))}
            </div>
          </div>

          <form action={joinTripAction} className="space-y-3">
            <div>
              <label htmlFor="home-join-code" className={`${labelClass} text-canvas/80`}>
                Join code
              </label>
              <input
                id="home-join-code"
                name="code"
                required
                placeholder="e.g. RAJ123"
                autoComplete="off"
                className={`${inputClass} uppercase tracking-wider`}
              />
            </div>
            <div>
              <label htmlFor="home-join-name" className={`${labelClass} text-canvas/80`}>
                Your name
              </label>
              <input
                id="home-join-name"
                name="name"
                required
                placeholder="e.g. Aman"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="home-join-email" className={`${labelClass} text-canvas/80`}>
                Email <span className="normal-case tracking-normal text-canvas/65">(optional)</span>
              </label>
              <input
                id="home-join-email"
                name="email"
                type="email"
                placeholder="you@email.com"
                className={inputClass}
              />
            </div>
            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-sm text-rose-100"
              >
                {error}
              </p>
            ) : null}
            <SubmitButton
              pendingLabel="Joining…"
              className={buttonClasses({ className: "w-full" })}
            >
              Join trip
              <IconArrowRight className="h-4 w-4" />
            </SubmitButton>
          </form>
        </div>
      </Card>
    </Reveal>
  );
}
