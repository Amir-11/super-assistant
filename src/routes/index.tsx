import { createFileRoute } from "@tanstack/react-router";
import { NavigatorChat } from "@/components/navigator/NavigatorChat";

const TITLE = "UPGRADRRR — Level up your digital world";
const DESCRIPTION =
  "Four specialists creating ambitious apps, websites, brand identities and digital campaigns. Talk to our AI Navigator in English or French.";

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
  { id: "MOD-01", no: "01", name: "Apps", stat: "Build speed", value: 92 },
  { id: "MOD-02", no: "02", name: "Websites", stat: "Wow factor", value: 98 },
  { id: "MOD-03", no: "03", name: "Graphic Design", stat: "Style", value: 95 },
  { id: "MOD-04", no: "04", name: "Digital Marketing", stat: "Reach", value: 90 },
];

const SEGMENTS = Array.from({ length: 20 }, (_, i) => i);

function Index() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_30%,color-mix(in_oklab,var(--primary)_32%,transparent),transparent)]"
      />
      <div aria-hidden className="nav-floor pointer-events-none absolute inset-x-[-30%] top-[26rem] h-[26rem]" />
      <div className="relative mx-auto flex max-w-7xl flex-col px-4 pt-4 sm:px-8">
        <header className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-background/40 px-5 py-4 backdrop-blur-xl">
          <span className="font-display text-base font-black tracking-tight">
            UPGRADR<span className="text-accent">RR</span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">LVL 00 / 04</span>
        </header>

        <section className="mt-16 flex flex-col items-center text-center sm:mt-24">
          <p className="rounded-full border border-border-strong bg-background/40 px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest text-accent backdrop-blur">
            ● Independent digital agency
          </p>
          <h1 className="mt-8 font-display text-5xl font-black uppercase leading-[0.88] tracking-tighter sm:text-8xl">
            Level up
            <br />
            your <span className="bg-brand bg-clip-text text-transparent">digital</span>
            <br />
            <span className="text-outline">world</span>
          </h1>
          <p className="mt-8 max-w-xl text-base text-muted-foreground sm:text-lg">
            Four specialists creating ambitious apps, websites, brand identities and digital campaigns. Talk it through with our
            AI Navigator — in English or French.
          </p>
          <a
            href="#navigator"
            className="mt-8 rounded-2xl bg-brand px-8 py-4 font-display text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow transition-transform hover:scale-[1.03]"
          >
            Talk to our AI ▶
          </a>
        </section>

        <section aria-label="Modules" className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((m) => (
            <article key={m.id} className="relative overflow-hidden rounded-[2rem] border border-border bg-card p-6 backdrop-blur-xl transition-colors hover:border-border-strong">
              <span aria-hidden className="text-outline absolute right-5 top-3 font-display text-6xl font-black leading-none">
                {m.no}
              </span>
              <p className="font-mono text-[11px] tracking-widest text-accent">{m.id}</p>
              <h2 className="mt-12 font-display text-lg font-black uppercase leading-none">{m.name}</h2>
              <div className="mt-6 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                <span>{m.stat}</span>
                <span>{m.value}/100</span>
              </div>
              <div aria-hidden className="mt-2 flex gap-[3px]">
                {SEGMENTS.map((i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-[2px] ${i < Math.round(m.value / 5) ? "bg-accent" : "bg-foreground/10"}`} />
                ))}
              </div>
            </article>
          ))}
        </section>
      </div>
      <NavigatorChat />
    </main>
  );
}
