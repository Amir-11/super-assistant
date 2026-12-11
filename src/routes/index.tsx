import { createFileRoute } from "@tanstack/react-router";

const TITLE = "UPGRADRRR — Level up your digital world";
const DESCRIPTION =
  "Four specialists creating ambitious apps, websites, brand identities and digital campaigns. Talk to our AI Navigator in English, French or Arabic.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MODULES = [
  { id: "MOD-01", name: "Apps", stat: "Build speed", value: 92 },
  { id: "MOD-02", name: "Websites", stat: "Wow factor", value: 98 },
  { id: "MOD-03", name: "Graphic Design", stat: "Style", value: 95 },
  { id: "MOD-04", name: "Digital Marketing", stat: "Reach", value: 90 },
];

function Index() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_10%,color-mix(in_oklab,var(--primary)_35%,transparent),transparent)]"
      />
      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-5 pb-32 pt-8 sm:px-8">
        <header className="flex items-center justify-between rounded-2xl border border-border bg-background/40 px-4 py-3 backdrop-blur-xl">
          <span className="font-display text-base font-extrabold tracking-tight">
            UPGRADR<span className="text-accent">RR</span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">LVL 00 // Spawn</span>
        </header>

        <section className="mt-20 sm:mt-28">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-accent">Independent digital agency</p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
            Level up your <span className="text-accent">digital world</span>
          </h1>
          <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
            Four specialists creating ambitious apps, websites, brand identities and digital campaigns. Open comms in the
            corner to talk to our AI Navigator — in English, French or Arabic.
          </p>
        </section>

        <section aria-label="Modules" className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((m) => (
            <article key={m.id} className="rounded-2xl border border-border bg-card/60 p-4 backdrop-blur-sm">
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground">{m.id}</p>
              <h2 className="mt-2 font-display text-sm font-bold">{m.name}</h2>
              <div className="mt-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                <span>{m.stat}</span>
                <span className="text-accent">{m.value}/100</span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-muted">
                <div className="h-full rounded-full bg-accent" style={{ width: `${m.value}%` }} />
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
