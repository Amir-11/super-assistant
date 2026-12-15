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

function Index() {
  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_30%,color-mix(in_oklab,var(--primary)_32%,transparent),transparent)]"
      />
      <NavigatorChat />
    </main>
  );
}
