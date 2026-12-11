import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MODULES, STRINGS, type BriefPrefill, type Lang } from "@/lib/navigator/config";
import { submitMissionLead } from "@/lib/navigator/leads.functions";

type Props = {
  lang: Lang;
  prefill: BriefPrefill;
  done: boolean;
  conversationId: string;
  getTranscript: () => { role: "user" | "assistant"; content: string }[];
  onDone: () => void;
};

type Module = (typeof MODULES)[number];
const isModule = (m: string): m is Module => (MODULES as readonly string[]).includes(m);

export function MissionBriefCard({ lang, prefill, done, conversationId, getTranscript, onDone }: Props) {
  const s = STRINGS[lang];
  const [name, setName] = useState(prefill.name ?? "");
  const [contact, setContact] = useState(prefill.contact ?? "");
  const [brief, setBrief] = useState(prefill.brief ?? "");
  const [modules, setModules] = useState<Module[]>((prefill.modules ?? []).filter(isModule));
  const submit = useServerFn(submitMissionLead);
  const mutation = useMutation({ mutationFn: submit, onSuccess: onDone });

  if (done) {
    return (
      <div role="status" className="rounded-lg border border-accent/50 px-3 py-2.5 font-mono text-[11px] font-semibold tracking-wider text-accent">
        {s.done}
      </div>
    );
  }

  const valid = name.trim().length > 0 && contact.trim().length >= 3 && brief.trim().length >= 5 && modules.length > 0;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || mutation.isPending) return;
    mutation.mutate({
      data: { name, contact, brief, modules, language: lang, conversationId, transcript: getTranscript() },
    });
  };
  const toggle = (m: Module) => setModules((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));
  const field = "border-border-strong bg-background/60 text-sm";
  const label = "font-mono text-[10px] uppercase tracking-widest text-muted-foreground";

  return (
    <form onSubmit={onSubmit} aria-label={s.formTitle} className="flex w-full flex-col gap-3 rounded-2xl border border-border-strong bg-card/60 p-4">
      <p className="font-mono text-[11px] font-semibold tracking-widest text-accent">▸ {s.formTitle}</p>
      <label className="flex flex-col gap-1">
        <span className={label}>{s.name}</span>
        <Input className={field} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label className="flex flex-col gap-1">
        <span className={label}>{s.contact}</span>
        <Input className={field} value={contact} maxLength={200} dir="ltr" onChange={(e) => setContact(e.target.value)} required />
      </label>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={`${label} mb-1.5`}>{s.modules}</legend>
        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {MODULES.map((m) => {
            const on = modules.includes(m);
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(m)}
                className={`rounded-md border px-2 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                  on ? "border-foreground bg-foreground text-background" : "border-border-strong text-muted-foreground hover:text-foreground"
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className={label}>{s.brief}</span>
        <Textarea className={`${field} min-h-20`} value={brief} maxLength={2000} onChange={(e) => setBrief(e.target.value)} required />
      </label>
      {mutation.isError && <p role="alert" className="text-xs text-destructive">{s.formError}</p>}
      <Button type="submit" disabled={!valid || mutation.isPending} className="rounded-full bg-foreground font-mono text-xs font-bold uppercase tracking-widest text-background hover:bg-foreground/90">
        {mutation.isPending ? s.transmitting : s.transmit}
      </Button>
    </form>
  );
}
